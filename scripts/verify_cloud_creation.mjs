/* 在独立 Deno 进程中使用虚拟账号和菜谱，不调用任何外部服务 */
import assert from "node:assert/strict";
import { CREATION_RULES } from "../supabase/functions/create-recipe/tutorial.js";

const endpoint = "https://example.invalid/create-recipe";
const sample = { ingredients: ["番茄", "鸡蛋"], flavors: ["清淡"], idea: "", cuisine: "", avoid: [] };
const results = [];
let handler;
let quotaError = "";
let unlimited = false;
let modelCalls = 0;
let dish = CREATION_RULES.example;

// 保存待测试的入口，避免测试进程监听真实端口
function captureHandler(callback) {
  handler = callback;
}

// 使用实际的 Supabase SDK，拦截认证、配额和生成请求
async function offlineResponse(url, options) {
  const target = new URL(url);
  if (target.pathname === "/auth/v1/user") {
    return Response.json({ id: "local-user", email_confirmed_at: "2026-12-13" });
  }
  if (target.pathname === "/rest/v1/rpc/recipe_quota") {
    const input = JSON.parse(options.body);
    assert.equal(input.account_id, "local-user");
    assert.equal(input.unlimited, undefined);
    if (unlimited) {
      return Response.json({ remaining: 0, unlimited: true, ticket: "sample" });
    }
    return Response.json({ remaining: 5, ticket: "sample", error: quotaError });
  }
  if (target.pathname === "/rest/v1/ai_recipe_calls") {
    results.push(JSON.parse(options.body).succeeded);
    return Response.json({ ticket: "sample" });
  }
  if (target.hostname === "api.deepseek.com") {
    const input = JSON.parse(options.body);
    assert.equal(input.model, "deepseek-flash");
    assert.equal(input.messages.length, 2);
    assert.equal(input.max_tokens, CREATION_RULES.maxTokens);
    modelCalls = modelCalls + 1;
    const message = { content: JSON.stringify(dish) };
    return Response.json({ choices: [{ finish_reason: "stop", message: message }] });
  }
  throw new Error("存在未预期的请求");
}

// 只使用临时测试身份
async function invoke(body) {
  const options = {
    method: "POST",
    headers: { Authorization: "Bearer mock-user" },
    body: JSON.stringify(body)
  };
  const response = await handler(new Request(endpoint, options));
  return response.json();
}

// 只在此测试进程中替换网络和环境变量
Deno.env.set("SUPABASE_URL", "https://example.invalid");
Deno.env.set("SUPABASE_SECRET_KEYS", "{}");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "local-test");
Deno.env.set("DEEPSEEK_API_KEY", "");
Deno.serve = captureHandler;
globalThis.fetch = offlineResponse;
await import("../supabase/functions/create-recipe/index.ts");
const visitor = await handler(new Request(endpoint, { method: "POST" }));
assert.equal(visitor.status, 401);
assert.equal((await invoke(sample)).error, "disabled");
Deno.env.set("DEEPSEEK_API_KEY", "local-test");
assert.equal((await invoke({ operation: "quota" })).remaining, 5);
const noIngredients = Object.assign({}, sample, { ingredients: [] });
assert.equal((await invoke(noIngredients)).error, "input");
const conflict = Object.assign({}, sample, { avoid: ["番茄"] });
assert.equal((await invoke(conflict)).error, "input");
const conflicts = [
  { ingredients: ["西红柿"], avoid: ["番茄"] },
  { flavors: ["不辣", "微辣"] },
  { flavors: ["蒜香"], avoid: ["大蒜"] },
  { ingredients: ["洗洁精"] },
  { ingredients: ["·"] },
  { ingredients: ["辣椒"], flavors: ["不辣"] }
];
for (const change of conflicts) {
  const request = Object.assign({}, sample, change);
  assert.equal((await invoke(request)).error, "input");
}
quotaError = "project_limit";
assert.equal((await invoke(sample)).error, quotaError);
assert.equal(modelCalls, 0);
quotaError = "";
// 客户端自行声明的身份不参与配额计算
const ordinary = Object.assign({}, sample, { flavors: [], unlimited: true, account_id: "other" });
const first = await invoke(ordinary);
assert.equal(first.unlimited, false);
assert.equal(first.remaining, 4);
assert.equal(first.recipe.name, dish.name);
dish = { name: "缺少步骤" };
assert.equal((await invoke(sample)).error, "invalid");
assert.equal(modelCalls, 2);
assert.deepEqual(results, [true, false]);
// 普通额度耗尽后，管理员查询和生成都应保留不限次状态
unlimited = true;
dish = CREATION_RULES.example;
const quota = await invoke({ operation: "quota" });
assert.equal(quota.unlimited, true);
const created = await invoke(sample);
assert.equal(created.unlimited, true);
assert.equal(created.remaining, 0);
assert.equal(created.recipe.name, dish.name);
assert.equal(modelCalls, 3);
console.log("CLOUD_CREATION_OK");
