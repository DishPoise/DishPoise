-- 只记录调用次数和结果，不存食材、备注、模型回答或密钥
create table public.ai_recipe_calls (
  ticket uuid primary key default gen_random_uuid(),
  account uuid not null,
  created_at timestamptz not null default now(),
  succeeded boolean
);

create index ai_recipe_calls_time on public.ai_recipe_calls (created_at);
alter table public.ai_recipe_calls enable row level security;
revoke all on public.ai_recipe_calls from public, anon, authenticated;
grant select, insert, update, delete on public.ai_recipe_calls to service_role;

-- 仅云函数可查询或预留名额。账号来自已核实的登录身份
create function public.recipe_quota(account_id uuid, reserve_slot boolean)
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
  mine integer;
  used integer;
  waiting integer;
  total integer;
  remaining integer;
  new_ticket uuid;
begin
  -- 同时收到多份请求时依次分配名额，调用模型之前就释放锁
  if reserve_slot then
    perform pg_advisory_xact_lock(hashtext('dishpoise.recipe_quota'));
    delete from public.ai_recipe_calls where created_at < midnight - interval '1 day';
  end if;

  select count(*),
         count(*) filter (where account = account_id),
         count(*) filter (where account = account_id and succeeded),
         count(*) filter (where account = account_id and succeeded is null
                           and created_at > now() - interval '2 minutes')
  into total, mine, used, waiting
  from public.ai_recipe_calls where created_at >= midnight;

  remaining := least(daily_recipes - used, daily_attempts - mine, project_limit - total);
  if total >= project_limit then
    return jsonb_build_object('error', 'project_limit', 'remaining', 0);
  end if;
  if remaining <= 0 then
    return jsonb_build_object('error', 'account_limit', 'remaining', 0);
  end if;
  if waiting > 0 then
    return jsonb_build_object('error', 'busy', 'remaining', remaining);
  end if;
  if reserve_slot then
    insert into public.ai_recipe_calls (account) values (account_id)
      returning ticket into new_ticket;
  end if;
  return jsonb_build_object('ticket', new_ticket, 'remaining', remaining);
end;
$$;

revoke execute on function public.recipe_quota(uuid, boolean) from public, anon, authenticated;
grant execute on function public.recipe_quota(uuid, boolean) to service_role;
