BEGIN;

-- 每个账号只保留一份资料，头像是压缩后的 JPEG，手机号不参与身份验证
CREATE TABLE public.account_details (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    contact_phone text CHECK (contact_phone ~ '^1[3-9][0-9]{9}$'),
    phone_tail text GENERATED ALWAYS AS (right(contact_phone, 4)) STORED,
    avatar text CHECK (
        octet_length(avatar) <= 32768
        AND avatar ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+={0,2}$'
    )
);

-- 客户端可以写入自己的号码，但查询时最多只能读到末四位
ALTER TABLE public.account_details ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.account_details FROM PUBLIC, anon, authenticated;
GRANT SELECT (user_id, phone_tail, avatar) ON public.account_details TO authenticated;
GRANT INSERT (user_id, contact_phone, avatar) ON public.account_details TO authenticated;
GRANT UPDATE (contact_phone, avatar) ON public.account_details TO authenticated;
GRANT INSERT ON public.account_details TO service_role;

CREATE POLICY account_details_read ON public.account_details FOR SELECT TO authenticated
    USING (user_id = (SELECT auth.uid()));
CREATE POLICY account_details_add ON public.account_details FOR INSERT TO authenticated
    WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY account_details_edit ON public.account_details FOR UPDATE TO authenticated
    USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

-- 老账号第一次修改资料时才创建记录，分开更新可避免不同设备相互覆盖
CREATE FUNCTION public.save_account_detail(field_name text, field_value text)
RETURNS void
LANGUAGE plpgsql SECURITY INVOKER
SET search_path = ''
AS $save$
DECLARE
    owner_id uuid := auth.uid();
BEGIN
    IF owner_id IS NULL THEN
        RAISE EXCEPTION '请先登录';
    END IF;
    INSERT INTO public.account_details (user_id) VALUES (owner_id)
    ON CONFLICT (user_id) DO NOTHING;

    IF field_name = 'phone' THEN
        UPDATE public.account_details SET contact_phone = field_value WHERE user_id = owner_id;
    ELSIF field_name = 'avatar' THEN
        UPDATE public.account_details SET avatar = field_value WHERE user_id = owner_id;
    ELSE
        RAISE EXCEPTION '无法识别的资料项';
    END IF;
END
$save$;

REVOKE EXECUTE ON FUNCTION public.save_account_detail(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_account_detail(text, text) TO authenticated;
COMMIT;
