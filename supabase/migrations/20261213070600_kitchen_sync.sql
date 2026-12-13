begin;

-- 每个账号仅保留一份厨房数据，版本号用于判断另一台设备是否先保存了修改
create table public.kitchen_sync (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null check (revision > 0),
  kitchen jsonb not null check (jsonb_typeof(kitchen) = 'object'),
  constraint kitchen_size check (octet_length(kitchen::text) <= 262144)
);

-- 未登录时没有访问权限，已登录的用户只能读写自己的记录
alter table public.kitchen_sync enable row level security;
revoke all on public.kitchen_sync from public, anon, authenticated;
grant select, insert, update (revision, kitchen) on public.kitchen_sync to authenticated;

create policy kitchen_read on public.kitchen_sync for select to authenticated
using ((select auth.uid()) = owner_id);

create policy kitchen_add on public.kitchen_sync for insert to authenticated
with check ((select auth.uid()) = owner_id);

create policy kitchen_change on public.kitchen_sync for update to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

commit;
