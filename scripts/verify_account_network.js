/* 在另一条公网线路检查登录与注册入口，不创建用户或提交密码 */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const origin = "https://localhost";
const healthPath = "/auth/v1/health";

/* 读取安装包里同一份公开地址和项目配置 */
function loadSettings() {
  const file = path.join(__dirname, "../frontend/scripts/services/cloud_account.js");
  const source = fs.readFileSync(file, "utf8");
  const context = {};
  vm.runInNewContext(source, context);
  return context.CLOUD_ACCOUNT;
}

/* 检查登录服务是否正常，并模拟 Android 网页发出的跨域预检 */
async function checkNetwork() {
  const settings = loadSettings();
  const start = Date.now();
  const health = await fetch(settings.url + healthPath, {
    headers: { apikey: settings.publishableKey },
    signal: AbortSignal.timeout(settings.timeoutMs)
  });
  assert.equal(health.status, 200);
  console.log("登录服务可用，耗时", Date.now() - start, "毫秒");

  const preflight = await fetch(settings.url + settings.registration, {
    method: "OPTIONS",
    headers: {
      Origin: origin,
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "apikey,content-type"
    },
    signal: AbortSignal.timeout(settings.timeoutMs)
  });
  assert.ok(preflight.ok, "注册入口不可用");
  const allowed = preflight.headers.get("access-control-allow-origin");
  assert.ok(allowed === origin || allowed === "*", "注册入口未允许当前来源");
  assert.match(preflight.headers.get("access-control-allow-methods"), /POST/);
  console.log("注册入口允许 Android 跨域请求");
}

checkNetwork();
