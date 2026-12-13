/* 在隔离浏览器中检查账号界面，所有请求都由本地测试响应 */
const assert = require("node:assert/strict");

/* 第一次读取遇到临时故障，第二次恢复，写操作始终返回失败 */
async function checkRetries() {
  var oldFetch = window.fetch;
  var oldDelay = CLOUD_ACCOUNT.retryDelayMs;
  var reads = 0;
  var writes = 0;

  /* 按请求类型记录实际尝试次数 */
  async function respond(url, options) {
    if (options.method === "POST") {
      writes = writes + 1;
    } else {
      reads = reads + 1;
      if (reads === 2) {
        return new Response("", { status: 200 });
      }
    }
    return new Response("", { status: 503 });
  }

  window.fetch = respond;
  CLOUD_ACCOUNT.retryDelayMs = 1;
  try {
    var read = await accountFetch("/test", { method: "GET" });
    var write = await accountFetch("/test", { method: "POST" });
    return [reads, read.status, writes, write.status];
  } finally {
    window.fetch = oldFetch;
    CLOUD_ACCOUNT.retryDelayMs = oldDelay;
  }
}

/* 连接测试只读取服务状态 */
async function serviceAvailable(route) {
  assert.equal(route.request().method(), "GET");
  await route.fulfill({ status: 200, json: { name: "Auth" } });
}

/* 模拟用户名已注册，核对输入法转换后的用户名 */
async function alreadyRegistered(route) {
  var body = route.request().postDataJSON();
  assert.equal(body.username, "烧饭abc");
  assert.equal(Array.from(body.password).length, 6);
  await route.fulfill({ status: 409, json: { error: "taken" } });
}

/* 验证错误提示、离线保护、重复用户名和密码清除 */
async function checkCloud(page) {
  assert.deepEqual(await page.evaluate(checkRetries), [2, 200, 1, 503]);
  await page.route("**/auth/v1/health", serviceAvailable);
  await page.route("**/functions/v1/register-username", alreadyRegistered);
  await page.locator(".van-tabbar-item").filter({ hasText: "我的" }).click();
  await page.getByText("登录 / 注册", { exact: true }).click();
  await page.getByText("测试连接", { exact: true }).click();
  await page.getByText(/已连上登录服务/).waitFor();
  await page.getByText("新用户注册", { exact: true }).click();
  var password = page.locator(".login-fields input[type=password]");
  var submit = page.locator(".login-actions button");
  var message = page.locator(".login-actions [role=status]");
  await page.locator(".login-fields input").first().fill("烧饭ＡＢＣ");
  await page.getByPlaceholder("给自己起个厨房昵称").fill("小葱");
  await password.fill("short");
  await submit.click();
  assert.match(await message.innerText(), /至少需要 6 个字符/);
  await password.fill("🍅🍅🍅🍅🍅");
  await submit.click();
  assert.match(await message.innerText(), /至少需要 6 个字符/);
  await password.fill("      ");
  await submit.click();
  assert.match(await message.innerText(), /至少需要 6 个字符/);
  await password.fill("甲".repeat(25));
  await submit.click();
  assert.match(await message.innerText(), /72 字节/);
  await password.fill("六个测试字符");
  await page.context().setOffline(true);
  await submit.click();
  assert.match(await message.innerText(), /当前离线/);
  await page.context().setOffline(false);
  await submit.click();
  await message.filter({ hasText: "用户名已被使用" }).waitFor();
  assert.equal(await password.inputValue(), "");
  await page.unroute("**/auth/v1/health", serviceAvailable);
  await page.unroute("**/functions/v1/register-username", alreadyRegistered);
  await page.reload();
}

module.exports = checkCloud;
