/* 在内存数据库中执行真实迁移，不连接线上项目或调用模型 */
import { PGlite } from "npm:@electric-sql/pglite@0.6.3";
import assert from "node:assert/strict";

const db = new PGlite();
const migrations = [
  "20261213122413_ai_recipe_quota.sql",
  "20261213130124_recipe_admin_quota.sql"
];
const addAdmin = "insert into public.ai_recipe_admins (account) values ($1)";

// 模拟 Supabase 的三个角色和管理员名单引用的账号表
async function prepare(admin) {
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
  await db.exec("create schema auth; create table auth.users(id uuid primary key);");
  for (const name of migrations) {
    const source = await Deno.readTextFile("supabase/migrations/" + name);
    await db.exec(source);
  }
  await db.query("insert into auth.users values ($1)", [admin]);
  await db.query(addAdmin, [admin]);
}

// 查询或预留一次生成，返回这次申请的状态
async function quota(account, reserve) {
  const sql = "select public.recipe_quota($1, $2) as quota";
  const result = await db.query(sql, [account, reserve]);
  return result.rows[0].quota;
}

// 只允许云函数读名单和申请名额，应用端无法直接改名单
async function checkRoles(user) {
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    await assert.rejects(quota(user, true), /permission denied/);
    await assert.rejects(db.exec("select * from public.ai_recipe_admins"), /permission denied/);
    await assert.rejects(db.query(addAdmin, [user]), /permission denied/);
    await db.exec("reset role");
  }
  await db.exec("set role service_role");
  await assert.rejects(db.query(addAdmin, [user]), /permission denied/);
}

// 记录一次模拟结果，最后一次尝试已用掉时优先提示额度用完
async function generate(account, succeeded) {
  const slot = await quota(account, true);
  assert.ok(slot.ticket);
  const next = await quota(account, true);
  assert.equal(next.ticket, undefined);
  if (slot.unlimited) {
    assert.equal(next.error, "busy");
  } else {
    assert.ok(["busy", "account_limit"].includes(next.error));
  }
  const sql = "update public.ai_recipe_calls set succeeded = $2 where ticket = $1";
  await db.query(sql, [slot.ticket, succeeded]);
}

// 先耗尽个人普通额度，再耗尽普通用户共享额度，管理员始终能继续
async function checkLimits(admin, user) {
  for (let turn = 0; turn < 105; turn = turn + 1) {
    await generate(admin, turn % 2 === 0);
  }
  const ordinary = await quota(user, false);
  assert.equal(ordinary.unlimited, false);
  assert.equal(ordinary.remaining, 5);
  await generate(user, false);
  assert.equal((await quota(user, false)).remaining, 5);
  for (let count = 0; count < 5; count = count + 1) {
    await generate(user, true);
  }
  assert.equal((await quota(user, true)).error, "account_limit");
  const other = crypto.randomUUID();
  for (let count = 0; count < 10; count = count + 1) {
    await generate(other, false);
  }
  assert.equal((await quota(other, true)).error, "account_limit");

  // 已有 16 次普通请求，再加 84 次刚好达到共享上限
  await db.exec("insert into public.ai_recipe_calls(account) select gen_random_uuid() from generate_series(1,84)");
  assert.equal((await quota(crypto.randomUUID(), true)).error, "project_limit");
  assert.equal((await quota(admin, false)).unlimited, true);
  await generate(admin, true);
}

// 删除模拟账号后授权自动失效，过去免计的请求不转扣普通名额
async function checkRemoval(admin) {
  await db.exec("reset role");
  await db.query("delete from auth.users where id = $1", [admin]);
  await db.exec("set role service_role");
  assert.equal((await quota(admin, false)).error, "project_limit");
  await db.exec("update public.ai_recipe_calls set created_at = now() - interval '3 days' where not exempt");
  const ordinary = await quota(admin, false);
  assert.equal(ordinary.unlimited, false);
  assert.equal(ordinary.remaining, 5);
}

const admin = crypto.randomUUID();
const user = crypto.randomUUID();
try {
  await prepare(admin);
  await checkRoles(user);
  await checkLimits(admin, user);
  await checkRemoval(admin);
  console.log("RECIPE_QUOTA_OK");
} finally {
  await db.close();
}
