-- 每条只存用户主动提交的正文、回执和处理状态，不读取个人厨房
create table public.app_feedback (
  id bigint generated always as identity primary key,
  receipt uuid not null unique,
  body text not null check (char_length(body) between 1 and 2000 and body ~ '[^[:space:]]'),
  created_at timestamptz not null default now(),
  is_read boolean not null default false
);
create index app_feedback_time on public.app_feedback (created_at);
create index app_feedback_unread on public.app_feedback (id) where not is_read;

-- 管理员只在部署时按已验证的登录账号绑定一次，改昵称或重新注册不能继承权限
create table public.feedback_readers (
  account uuid primary key references auth.users(id) on delete cascade
);
alter table public.feedback_readers enable row level security;
alter table public.app_feedback enable row level security;
revoke all on public.feedback_readers, public.app_feedback from public, anon, authenticated;

do $bind$
declare
  owner_id uuid;
begin
  select id into strict owner_id from auth.users
  where email = 'u006f00630074006f00720061006e00670065@dishpoise.invalid'
    and email_confirmed_at is not null and deleted_at is null and not is_anonymous
    and (banned_until is null or banned_until <= now());
  insert into public.feedback_readers (account) values (owner_id);
end
$bind$;

-- 客户端只能确认自己是否为收件人，普通用户也不能把自己加入名单
grant select on public.feedback_readers to authenticated;
create policy own_reader_status on public.feedback_readers for select to authenticated
  using (account = (select auth.uid()));

-- 提交者不能指定时间或已读状态，重复提交相同回执也不会产生第二条
grant insert (receipt, body) on public.app_feedback to anon, authenticated;
create policy submit_feedback on public.app_feedback for insert to anon, authenticated
  with check (not is_read and created_at = now());

-- 管理员只能查看和标记已读，不能改正文或删除反馈
grant select (id, body, created_at, is_read), update (is_read) on public.app_feedback to authenticated;
create policy inbox_read on public.app_feedback for select to authenticated
  using (exists (select 1 from public.feedback_readers where account = (select auth.uid())));
create policy inbox_mark on public.app_feedback for update to authenticated
  using (exists (select 1 from public.feedback_readers where account = (select auth.uid())))
  with check (is_read and exists (select 1 from public.feedback_readers where account = (select auth.uid())));

-- 只允许触发器统计全站写入量，不给访客和普通账号开放查询权限
create schema feedback_internal;
revoke all on schema feedback_internal from public, anon, authenticated;
create function feedback_internal.check_volume() returns trigger
language plpgsql security definer set search_path = ''
as $limit$
declare
  minute_limit constant integer := 30;
  day_limit constant integer := 500;
  recent integer;
  daily integer;
begin
  if auth.uid() is null and current_setting('role') <> 'anon' then
    raise exception 'feedback_identity';
  end if;
  perform pg_advisory_xact_lock(hashtext('dishpoise.feedback'));
  select count(*) filter (where created_at > now() - interval '1 minute'), count(*)
    into recent, daily from public.app_feedback where created_at > now() - interval '24 hours';
  if recent >= minute_limit or daily >= day_limit then
    raise exception 'feedback_busy';
  end if;
  return new;
end
$limit$;
revoke all on function feedback_internal.check_volume() from public, anon, authenticated;
create trigger check_feedback_volume before insert on public.app_feedback
  for each row execute function feedback_internal.check_volume();
