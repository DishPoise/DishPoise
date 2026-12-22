BEGIN;

-- 登录名随用户 ID 保存，账号彻底删除时由数据库一并清除
CREATE TABLE dishpoise_reports.login_names (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username text NOT NULL
);
ALTER TABLE dishpoise_reports.login_names ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON dishpoise_reports.login_names FROM PUBLIC, anon, authenticated;

-- 将内部邮箱还原成注册时规范化的登录名，其他类型的账号返回空值
CREATE FUNCTION dishpoise_reports.decode_login(account_email text)
RETURNS text
LANGUAGE plpgsql IMMUTABLE STRICT
SET search_path = ''
AS $decode$
DECLARE
    -- 与注册函数保持一致，每个字符用四位十六进制数表示
    email_pattern constant text := '^u((?:[0-9a-f]{4}){3,15})@dishpoise[.]invalid$';
    encoded text;
    hex_letter text;
    code_point integer;
    username text := '';
BEGIN
    encoded := substring(account_email FROM email_pattern);
    IF encoded IS NULL THEN
        RETURN NULL;
    END IF;

    FOR position_in_name IN 1..length(encoded) BY 4 LOOP
        hex_letter := substr(encoded, position_in_name, 4);
        code_point := ('x' || hex_letter)::bit(16)::integer;
        -- 只接受数字、小写字母、下划线和注册页允许的汉字
        IF code_point BETWEEN ascii('0') AND ascii('9')
           OR code_point BETWEEN ascii('a') AND ascii('z')
           OR code_point = ascii('_')
           OR code_point BETWEEN ascii('一') AND ascii('龥') THEN
            username := username || chr(code_point);
        ELSE
            RETURN NULL;
        END IF;
    END LOOP;
    RETURN username;
END
$decode$;

-- 仅由账号表触发，注册服务无需获得私有表的直接写权限
CREATE FUNCTION dishpoise_reports.sync_login_name()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $sync$
DECLARE
    login_name text;
BEGIN
    IF NEW.deleted_at IS NULL AND NOT NEW.is_anonymous THEN
        login_name := dishpoise_reports.decode_login(NEW.email);
    END IF;

    IF login_name IS NULL THEN
        DELETE FROM dishpoise_reports.login_names WHERE user_id = NEW.id;
    ELSE
        INSERT INTO dishpoise_reports.login_names (user_id, username)
        VALUES (NEW.id, login_name)
        ON CONFLICT (user_id) DO UPDATE SET username = EXCLUDED.username;
    END IF;
    RETURN NEW;
EXCEPTION WHEN OTHERS THEN
    -- 新注册先保证能登录，由概览临时还原。已有账号变更失败时回滚，避免留下旧名
    IF TG_OP <> 'INSERT' THEN
        RAISE;
    END IF;
    RAISE WARNING '未能保存新账号登录名，错误码 %', SQLSTATE;
    RETURN NEW;
END
$sync$;

REVOKE EXECUTE ON FUNCTION dishpoise_reports.decode_login(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION dishpoise_reports.sync_login_name() FROM PUBLIC, anon, authenticated;

-- 先监听新注册和身份变更，再补齐历史账号，避免部署期间漏掉新用户
CREATE TRIGGER dishpoise_sync_login_name
AFTER INSERT OR UPDATE OF email, deleted_at, is_anonymous ON auth.users
FOR EACH ROW EXECUTE FUNCTION dishpoise_reports.sync_login_name();

WITH existing_accounts AS MATERIALIZED (
    SELECT id, dishpoise_reports.decode_login(email) AS username
    FROM auth.users
    WHERE deleted_at IS NULL AND NOT is_anonymous
)
INSERT INTO dishpoise_reports.login_names (user_id, username)
SELECT id, username FROM existing_accounts WHERE username IS NOT NULL;

-- 保留原视图的地址和列名，平时直接读取已保存的用户名
CREATE OR REPLACE VIEW dishpoise_reports.user_overview WITH (security_invoker = true) AS
WITH accounts AS (
    SELECT id, email, created_at
    FROM auth.users
    WHERE deleted_at IS NULL AND NOT is_anonymous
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
SELECT coalesce(names.username, dishpoise_reports.decode_login(accounts.email), '其他账号格式') AS "登录用户名",
       to_char(accounts.created_at AT TIME ZONE 'Asia/Shanghai', 'YYYY-MM-DD HH24:MI:SS') AS "注册时间（北京）",
       round(octet_length(kitchen_sync.kitchen::text) / 1024.0, 2) AS "厨房占用（KiB）",
       coalesce(ai_stats.requests, 0) AS "今日AI请求",
       coalesce(ai_stats.successes, 0) AS "今日AI成功",
       coalesce(ai_stats.retained, 0) AS "现存AI请求数",
       accounts.id AS user_id
FROM accounts
LEFT JOIN dishpoise_reports.login_names AS names ON names.user_id = accounts.id
LEFT JOIN public.kitchen_sync ON kitchen_sync.owner_id = accounts.id
LEFT JOIN ai_stats ON ai_stats.account = accounts.id
ORDER BY accounts.created_at DESC, accounts.id;

COMMIT;
