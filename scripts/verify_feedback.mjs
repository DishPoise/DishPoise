/* 在内存数据库中执行实际迁移，模拟访客、普通账号和收件人 */
import { PGlite } from "npm:@electric-sql/pglite@0.6.3";
import assert from "node:assert/strict";

const db = new PGlite();
const migration = "supabase/migrations/20261214153758_user_feedback.sql";
const admin = crypto.randomUUID();
const other = crypto.randomUUID();
const message = "## 做法建议\n\n**蒸蛋**能否显示锅盖状态？";
const receipt = crypto.randomUUID();
const send = "insert into public.app_feedback (receipt, body) values ($1, $2)";
const inbox = "select id, body, is_read from public.app_feedback order by id";

// 模拟登录服务传入的账号编号，避免测试接触真实用户
async function prepare() {
  await db.exec("create role anon; create role authenticated; create schema auth;");
  await db.exec(`
    create table auth.users (
      id uuid primary key, email text, email_confirmed_at timestamptz, deleted_at timestamptz,
      is_anonymous boolean default false, banned_until timestamptz
    );
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    grant usage on schema auth to anon, authenticated;
  `);
  const email = "u006f00630074006f00720061006e00670065@dishpoise.invalid";
  await db.query("insert into auth.users (id,email,email_confirmed_at) values ($1,$2,now())", [admin, email]);
  await db.exec(await Deno.readTextFile(migration));
}

// 切换到指定用户，验证同一角色下的账号隔离
async function signIn(id) {
  await db.exec("set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
}

// 发送只需要正文和回执，不能通过请求修改状态、发件时间或收件人
async function checkSubmit() {
  await db.exec("set role anon");
  await db.query(send, [receipt, message]);
  await assert.rejects(db.query(send, [receipt, message]), /duplicate key/);
  await assert.rejects(db.query(send, [crypto.randomUUID(), "  \n "]), /check constraint/);
  await assert.rejects(db.query(send, [crypto.randomUUID(), "菜".repeat(2001)]), /check constraint/);
  await assert.rejects(db.query(inbox), /permission denied/);
  await signIn(other);
  await db.query(send, [crypto.randomUUID(), "来自普通账号"]);
  assert.equal((await db.query(inbox)).rows.length, 0);
  await assert.rejects(db.query("insert into public.feedback_readers values ($1)", [other]), /permission denied/);
  await db.exec("update public.app_feedback set is_read = true");
}

// 管理员可以看两种来源的消息，不能修改正文，也不能把权限转交给其他账号
async function checkInbox() {
  await signIn(admin);
  const items = (await db.query(inbox)).rows;
  assert.equal(items.length, 2);
  assert.equal(items[0].body, message);
  assert.equal(items[0].is_read, false);
  await db.query("update public.app_feedback set is_read = true where id = $1", [items[0].id]);
  assert.equal((await db.query(inbox)).rows[0].is_read, true);
  await assert.rejects(db.exec("update public.app_feedback set body = '改写'"), /permission denied/);
  await assert.rejects(db.exec("delete from public.app_feedback"), /permission denied/);
  await db.exec("reset role");
  await db.query("delete from auth.users where id = $1", [admin]);
  await signIn(admin);
  assert.equal((await db.query(inbox)).rows.length, 0);
}

// 读取权限被撤销后仍可按普通用户身份发送，但不能超过全站限额
async function checkVolume() {
  // 前面已经有两条，本次补到一分钟三十条
  for (let count = 2; count < 30; count = count + 1) {
    await db.query(send, [crypto.randomUUID(), "限额测试"]);
  }
  await assert.rejects(db.query(send, [crypto.randomUUID(), "超出限额"]), /feedback_busy/);
}

try {
  await prepare();
  await checkSubmit();
  await checkInbox();
  await checkVolume();
  console.log("FEEDBACK_PERMISSIONS_OK");
} finally {
  await db.close();
}
