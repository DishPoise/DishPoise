BEGIN;

-- 独立分组只存查询定义，沿用查询者本人的底表权限
CREATE SCHEMA dishpoise_reports;
CREATE VIEW dishpoise_reports.user_overview WITH (security_invoker = true) AS
-- 饭事有谱 · 每个注册账号一行。时间按北京时间，厨房占用按同步额度计算
WITH accounts AS (
    -- 取出 u 和内部邮箱后缀之间的编码，同时保留所有正常注册的账号
    SELECT id, created_at,
           substring(email FROM '^u((?:[0-9a-f]{4}){3,15})@dishpoise[.]invalid$') AS hex_name
    FROM auth.users
    WHERE deleted_at IS NULL AND NOT is_anonymous
),
letters AS (
    -- 从第 1、5、9 等位置各取四位十六进制数，再转成字符编号
    SELECT id, start_at,
           ('x' || substr(hex_name, start_at, 4))::bit(16)::int AS code_point
    FROM accounts
    CROSS JOIN LATERAL generate_series(1, length(hex_name), 4) AS positions(start_at)
),
names AS (
    -- 将有效字符按原始位置拼回用户名，异常编码不影响其他账号
    SELECT id, string_agg(
        CASE
            WHEN code_point BETWEEN 48 AND 57 THEN chr(code_point)
            WHEN code_point BETWEEN 97 AND 122 THEN chr(code_point)
            WHEN code_point BETWEEN 19968 AND 40869 THEN chr(code_point)
            WHEN code_point = 95 THEN '_'
            ELSE '?'
        END,
        '' ORDER BY start_at
    ) AS username
    FROM letters
    GROUP BY id
),
ai_stats AS (
    -- 先汇总再关联，同一个用户调用多次也只占一行
    SELECT account,
           count(*) AS retained,
           count(*) FILTER (WHERE created_at >= today_start) AS requests,
           count(*) FILTER (WHERE created_at >= today_start AND succeeded IS TRUE) AS successes
    FROM public.ai_recipe_calls
    CROSS JOIN (SELECT date_trunc('day', now(), 'Asia/Shanghai') AS today_start) AS clock
    GROUP BY account
)
SELECT coalesce(names.username, '其他账号格式') AS "登录用户名",
       to_char(accounts.created_at AT TIME ZONE 'Asia/Shanghai', 'YYYY-MM-DD HH24:MI:SS') AS "注册时间（北京）",
       round(octet_length(kitchen_sync.kitchen::text) / 1024.0, 2) AS "厨房占用（KiB）",
       coalesce(ai_stats.requests, 0) AS "今日AI请求",
       coalesce(ai_stats.successes, 0) AS "今日AI成功",
       coalesce(ai_stats.retained, 0) AS "现存AI请求数",
       accounts.id AS user_id
FROM accounts
LEFT JOIN names ON names.id = accounts.id
LEFT JOIN public.kitchen_sync ON kitchen_sync.owner_id = accounts.id
LEFT JOIN ai_stats ON ai_stats.account = accounts.id
ORDER BY accounts.created_at DESC, accounts.id;

-- 若部署环境会自动给应用角色开放报表，整次创建回滚
DO $check$
BEGIN
    IF has_schema_privilege('anon', 'dishpoise_reports', 'USAGE')
       OR has_schema_privilege('authenticated', 'dishpoise_reports', 'USAGE') THEN
        RAISE EXCEPTION '应用角色不应访问管理报表';
    END IF;
END
$check$;

COMMIT;
