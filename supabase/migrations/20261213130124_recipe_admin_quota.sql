-- 这里只管理云创作次数，名单里的账号不会获得其他数据权限
create table public.ai_recipe_admins (
  account uuid primary key references auth.users(id) on delete cascade
);

alter table public.ai_recipe_admins enable row level security;
revoke all on public.ai_recipe_admins from public, anon, authenticated, service_role;
grant select on public.ai_recipe_admins to service_role;

-- 记住发起请求时是否免计次数，日后调整名单不影响其他人的额度
alter table public.ai_recipe_calls
  add column exempt boolean not null default false;

-- 沿用已有云函数的接口，账号编号由云端核实后传入
create or replace function public.recipe_quota(account_id uuid, reserve_slot boolean)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  daily_recipes constant integer := 5;
  daily_attempts constant integer := 10;
  project_limit constant integer := 100;
  midnight timestamptz := date_trunc('day', now(), 'Asia/Shanghai');
  unlimited boolean;
  remaining integer;
  mine integer;
  used integer;
  total integer;
  new_ticket uuid;
begin
  -- 在同一个事务内检查上限和写入预留记录
  if reserve_slot then
    perform pg_advisory_xact_lock(hashtext('dishpoise.recipe_quota'));
    delete from public.ai_recipe_calls where created_at < midnight - interval '1 day';
  end if;

  select exists (
    select 1 from public.ai_recipe_admins where account = account_id
  ) into unlimited;

  -- 普通名额只统计正常扣次的请求，管理员不参与分摊
  select count(*),
         count(*) filter (where account = account_id),
         count(*) filter (where account = account_id and succeeded)
  into total, mine, used
  from public.ai_recipe_calls
  where created_at >= midnight and not exempt;

  remaining := greatest(0, least(daily_recipes - used, daily_attempts - mine, project_limit - total));
  if not unlimited then
    if total >= project_limit then
      return jsonb_build_object('error', 'project_limit', 'remaining', 0);
    end if;
    if remaining = 0 then
      return jsonb_build_object('error', 'account_limit', 'remaining', 0);
    end if;
  end if;

  -- 跨过零点也要等上一份生成结束，避免连点导致重复付费
  if reserve_slot then
    if exists (
      select 1 from public.ai_recipe_calls
      where account = account_id and succeeded is null
        and created_at > now() - interval '2 minutes'
    ) then
      return jsonb_build_object('error', 'busy', 'remaining', remaining, 'unlimited', unlimited);
    end if;
    insert into public.ai_recipe_calls (account, exempt)
      values (account_id, unlimited)
      returning ticket into new_ticket;
  end if;

  return jsonb_build_object('ticket', new_ticket, 'remaining', remaining, 'unlimited', unlimited);
end;
$$;

revoke execute on function public.recipe_quota(uuid, boolean) from public, anon, authenticated;
grant execute on function public.recipe_quota(uuid, boolean) to service_role;
