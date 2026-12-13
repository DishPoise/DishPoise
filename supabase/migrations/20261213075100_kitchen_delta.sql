begin;

-- 查询时只返回比设备版本新的块，保存时按版本合并改动
-- 账号由当前会话决定，原表的行级策略和容量限制继续生效
create function public.kitchen_delta(
  p_owner uuid,
  p_known bigint,
  p_put jsonb default null,
  p_remove text[] default '{}'
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  current_rev bigint;
  document jsonb;
  blocks jsonb;
  changes jsonb;
  names jsonb;
  item record;
begin
  if auth.uid() is null or p_owner is distinct from auth.uid() then
    raise exception 'account';
  end if;
  select revision, kitchen into current_rev, document
  from public.kitchen_sync where owner_id = p_owner;

  if not found then
    current_rev := 0;
    document := '{"format":2,"blocks":{}}';
  end if;
  blocks := document -> 'blocks';

  if p_put is null then
    -- 旧版数据仍按原样返回，由客户端校验转换
    if not (document ? 'format') then
      return jsonb_build_object('legacy', document, 'revision', current_rev,
        'bytes', octet_length(document::text));
    end if;
    if document ->> 'format' <> '2' or blocks is null or p_known > current_rev then
      raise exception 'format';
    end if;
    if current_rev = p_known then
      return jsonb_build_object('revision', current_rev, 'bytes', octet_length(document::text));
    end if;
    select jsonb_agg(key), jsonb_object_agg(key, value -> 1)
      filter (where (value ->> 0)::bigint > p_known)
    into names, changes from jsonb_each(blocks);
    return jsonb_build_object('revision', current_rev, 'names', names,
      'changes', changes, 'bytes', octet_length(document::text));
  end if;

  -- 其他设备抢先写入时让调用方重新读取，不覆盖更新
  if current_rev is distinct from p_known then
    return jsonb_build_object('conflict', true);
  end if;
  if document ? 'format' and document ->> 'format' <> '2' then
    raise exception 'format';
  end if;
  blocks := coalesce(blocks, '{}'::jsonb) - p_remove;
  for item in select key, value from jsonb_each(p_put) loop
    if item.key !~ '^[srth][0-9]+$' or jsonb_typeof(item.value) <> 'string' then
      raise exception 'format';
    end if;
    blocks := jsonb_set(blocks, array[item.key], jsonb_build_array(current_rev + 1, item.value));
  end loop;
  if not (blocks ?& array['s0','r0','t0','h0']) then
    raise exception 'format';
  end if;
  document := jsonb_build_object('format', 2, 'blocks', blocks);
  if current_rev = 0 then
    insert into public.kitchen_sync(owner_id, revision, kitchen)
    values (p_owner, 1, document) on conflict do nothing;
  else
    update public.kitchen_sync set revision = current_rev + 1, kitchen = document
    where owner_id = p_owner and revision = current_rev;
  end if;
  if not found then
    return jsonb_build_object('conflict', true);
  end if;
  return jsonb_build_object('revision', current_rev + 1, 'bytes', octet_length(document::text));
end;
$$;

revoke execute on function public.kitchen_delta(uuid,bigint,jsonb,text[]) from public, anon;
grant execute on function public.kitchen_delta(uuid,bigint,jsonb,text[]) to authenticated;

commit;
