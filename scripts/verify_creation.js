/* 通过浏览器里的模拟接口测试自创页，不需要安装模型或购买额度 */
const assert = require("node:assert/strict");

/* 固定配方既包含重复提到的鸡蛋，也包含分两次加入的盐 */
function eggRecipe(style) {
  return {
    formatVersion: 1,
    servings: 2,
    name: style + "香菇炒蛋",
    minutes: 15,
    steps: [
      { title: "切配", heat: "常温", timerSeconds: 0, motion: "切片", action: "【香菇 120 克】切片，【鸡蛋 2 个】加【盐 1 克】打散。" },
      { title: "炒鸡蛋", heat: "中火", timerSeconds: 45, motion: "翻炒", action: "锅内加【食用油 12 克】，倒入【蛋液 100 克】推炒45秒盛出。" },
      { title: "炒熟", heat: "中火", timerSeconds: 240, motion: "翻炒", action: "炒香菇4分钟，倒回鸡蛋，放【食盐 1 克】炒熟。" }
    ]
  };
}

/* 标记手机请求，断言只连接官方接口，不记录用户的请求头内容 */
function simulatePhone() {
  window.creationTest = { calls: 0 };

  /* 模拟安卓环境 */
  function platform() {
    return "android";
  }

  /* 本测试只注册联网插件 */
  function available(name) {
    return name === "CapacitorHttp";
  }

  /* 密钥仅允许进入向 DeepSeek 发送的授权头 */
  async function request(options) {
    var state = window.creationTest;
    state.calls = state.calls + 1;
    state.endpoint = options.url;
    state.authorized = options.headers.Authorization === "Bearer temporary-example";
    state.redirectsDisabled = options.disableRedirects;
    state.cleanBody = !JSON.stringify(options.data).includes("temporary-example");
    if (state.calls === 1) {
      return { status: 401 };
    }
    var message = { content: JSON.stringify(window.testDish) };
    return { status: 200, data: { choices: [{ message: message }] } };
  }

  window.Capacitor = {
    getPlatform: platform,
    isPluginAvailable: available,
    Plugins: { CapacitorHttp: { request: request } }
  };
}

/* 读取模拟请求状态和本次会话的存储检查结果 */
function phoneResult() {
  var state = window.creationTest;
  var saved = JSON.stringify(localStorage) + JSON.stringify(sessionStorage);
  state.cleanStorage = !saved.includes("temporary-example");
  return state;
}

/* 提供模拟服务的返回内容 */
function assignDish(dish) {
  window.testDish = dish;
}

/* 每次使用独立页面，检查底栏位置和手动添加的自由食材 */
async function openCreation(browser, serveLocal, loaded, phone) {
  var page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 360, height: 800 } });
  page.setDefaultTimeout(9000);
  if (phone) {
    await page.addInitScript(simulatePhone);
  }
  await page.route("**/*", serveLocal);
  await page.goto("http://localhost/index.html");
  await page.waitForFunction(loaded);
  var tabs = page.locator(".van-tabbar-item");
  assert.equal(await tabs.count(), 5);
  assert.equal(await tabs.nth(1).innerText(), "自创");
  await tabs.nth(1).click();
  await page.getByLabel("输入食材").fill("香菇，鸡蛋、鸡蛋");
  await page.getByText("加入", { exact: true }).click();
  assert.equal(await page.locator(".creation-selected button").count(), 2);
  return page;
}

/* 从本机存储读回教程，避免只检查当前页面的临时数据 */
function tutorialIds() {
  var ids = [];
  for (var dish of loadUserRecipesList()) {
    if (dish.tutorialVersion) {
      ids.push(dish.id);
    }
  }
  return ids;
}

/* 电脑版可按多个菜系依次获取不同草稿，改变选择后清除旧预览 */
async function checkComputer(browser, serveLocal, loaded) {
  var page = await openCreation(browser, serveLocal, loaded, false);
  var calls = [];
  var target = page.locator(".creation-form");
  var generate = target.locator(".creation-bar .creation-submit");

  /* 候选列在服务端返回之前不能作为已生成结果出现 */
  async function recipeResponse(route) {
    var input = route.request().postDataJSON();
    calls.push(input);
    await route.fulfill({ json: eggRecipe(input.cuisine) });
  }

  await page.route("**/api/v1/ai/create-recipe", recipeResponse);
  await generate.click();
  await target.getByText(/选个菜系/).waitFor();
  assert.equal(calls.length, 0);
  await target.getByText("粤菜", { exact: true }).click();
  await target.getByText("苏菜", { exact: true }).click();
  await target.getByText("不辣", { exact: true }).click();
  await page.locator("#creation-idea").fill("少油，配米饭");
  await generate.click();
  var results = target.locator(".creation-result");
  await results.nth(1).waitFor();
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0].ingredients, ["香菇", "鸡蛋"]);
  assert.deepEqual(calls[1].flavors, ["不辣"]);
  assert.equal(calls[1].idea, "少油，配米饭");
  assert.equal(calls[1].cuisine, "苏菜");
  await results.nth(1).getByText("打开教程").waitFor();
  assert.equal((await page.evaluate(tutorialIds)).length, 2);
  await results.first().locator("summary").click();
  var amounts = await results.first().locator("details").innerText();
  assert.match(amounts, /鸡蛋\s*100 克/);
  assert.match(amounts, /食盐\s*2 克/);
  await results.first().getByText("打开教程").click();
  await page.locator(".dish-headline h1").filter({ hasText: "粤菜香菇炒蛋" }).waitFor();
  await page.getByLabel("返回上一页").click();
  await generate.click();
  await results.nth(1).getByText("打开教程").waitFor();
  assert.equal((await page.evaluate(tutorialIds)).length, 2);
  await page.getByLabel("移除香菇").click();
  assert.equal(await results.count(), 0);

  var pending = [];

  /* 模拟服务器仍在生成第一道菜，让用户有机会停止等待 */
  async function holdRequest(route) {
    pending.push(route);
  }
  await page.route("**/api/v1/ai/create-recipe", holdRequest);
  var waiting = page.waitForRequest("**/api/v1/ai/create-recipe");
  await generate.click();
  await waiting;
  await target.getByText("停止等待").click();
  await target.getByText("已停止等待").waitFor();
  assert.equal(pending.length, 1);
  assert.equal((await page.evaluate(tutorialIds)).length, 2);
  assert.equal(await results.count(), 0);
  await page.close();
}

/* 本机重做时带回具体错误，即使另一道菜仍然有错也要保存合格的教程 */
async function checkPartialImport(browser, serveLocal, loaded) {
  var page = await openCreation(browser, serveLocal, loaded, false);
  var target = page.locator(".creation-form");
  var calls = [];

  /* 第一道第二次生成时修复计时，第二道保留错误 */
  async function respondWithCorrections(route) {
    var input = route.request().postDataJSON();
    calls.push(input);
    var dish = eggRecipe(input.cuisine);
    if (!input.correction || input.cuisine === "苏菜") {
      dish.steps[1].timerSeconds = -1;
    }
    await route.fulfill({ json: dish });
  }

  await page.route("**/api/v1/ai/create-recipe", respondWithCorrections);
  await target.getByText("粤菜", { exact: true }).click();
  await target.getByText("苏菜", { exact: true }).click();
  await target.getByText("生成 2 道菜").click();
  await target.getByText("打开教程").waitFor();
  assert.equal(calls.length, 4);
  assert.match(calls[1].correction, /第 2 步.*整数秒/);
  assert.match(calls[3].correction, /第 2 步.*整数秒/);
  assert.match(await target.locator(".creation-message").innerText(), /苏菜.*第 2 步/);
  assert.equal(await target.locator(".creation-result").count(), 1);
  assert.equal((await page.evaluate(tutorialIds)).length, 1);
  await page.close();
}

/* 手机只选口味也能请求，缺密钥和错误密钥均不能显示虚构结果 */
async function checkPhone(browser, serveLocal, loaded) {
  var page = await openCreation(browser, serveLocal, loaded, true);
  await page.evaluate(assignDish, eggRecipe("家常"));
  var target = page.locator(".creation-form");
  var generate = target.locator(".creation-bar .creation-submit");
  await target.getByText("清淡", { exact: true }).click();
  await generate.click();
  assert.equal((await page.evaluate(phoneResult)).calls, 0);
  var key = page.getByLabel("DeepSeek API 密钥");
  await key.fill("temporary-example");
  await generate.click();
  await target.getByText(/无法验证/).waitFor();
  assert.equal(await target.locator(".creation-result").count(), 0);
  await generate.click();
  await page.locator(".recipe-book").waitFor();
  await page.locator(".dish-headline h1").filter({ hasText: "家常香菇炒蛋" }).waitFor();
  var ids = await page.evaluate(tutorialIds);
  assert.equal(ids.length, 1);
  await page.getByText("专注跟做", { exact: true }).click();
  await page.locator(".focus-screen .focus-copy").waitFor();
  var state = await page.evaluate(phoneResult);
  assert.equal(state.calls, 2);
  assert.equal(state.endpoint, "https://api.deepseek.com/chat/completions");
  assert.ok(state.authorized && state.redirectsDisabled && state.cleanStorage && state.cleanBody);
  await page.reload();
  await page.locator(".van-tabbar-item").nth(1).click();
  assert.equal(await key.inputValue(), "");
  assert.deepEqual(await page.evaluate(tutorialIds), ids);
  await page.close();
}

/* 单道生成不打断正在进行的其他计时，关闭开关后由用户选择是否导入 */
async function checkImportPreference(browser, serveLocal, loaded) {
  var page = await openCreation(browser, serveLocal, loaded, false);
  var target = page.locator(".creation-form");
  var control = target.getByLabel("生成后自动加入教程");
  await control.click();
  await page.reload();
  await page.waitForFunction(loaded);
  await page.locator(".van-tabbar-item").nth(1).click();
  assert.equal(await control.getAttribute("aria-checked"), "false");

  /* 只返回测试配方，检查在储存失败后重新点击不会重复添加 */
  async function dishResponse(route) {
    await route.fulfill({ json: eggRecipe("鲜香") });
  }
  await page.route("**/api/v1/ai/create-recipe", dishResponse);
  await page.getByLabel("输入食材").fill("香菇，鸡蛋");
  await target.getByText("清淡", { exact: true }).click();
  await target.getByText("生成一道菜").click();
  var open = target.getByText("加入教程并跟做");
  await open.waitFor();
  assert.equal((await page.evaluate(tutorialIds)).length, 0);
  await page.evaluate(blockSave);
  await open.click();
  await target.locator(".creation-message").filter({ hasText: "教程未保存" }).waitFor();
  assert.equal((await page.evaluate(tutorialIds)).length, 0);
  await page.evaluate(restoreSave);
  await open.click();
  await page.locator(".recipe-book").waitFor();
  assert.equal((await page.evaluate(tutorialIds)).length, 1);
  await page.getByLabel("返回上一页").click();
  await control.click();
  await page.evaluate(pauseAnotherDish);
  await target.getByText("生成一道菜").click();
  await target.getByText("打开教程").waitFor();
  assert.equal(await page.locator(".recipe-book").count(), 0);
  assert.equal((await page.evaluate(tutorialIds)).length, 1);
  await page.close();

  /* 模拟空间不足，不修改测试页面以外的浏览器存储 */
  function blockSave() {
    window.normalSave = window.saveUserRecipesList;
    window.saveUserRecipesList = failWrite;

    /* 拒绝本轮写入 */
    function failWrite() {
      return false;
    }
  }

  /* 恢复正常的本机保存 */
  function restoreSave() {
    window.saveUserRecipesList = window.normalSave;
  }

  /* 模拟另一道菜仍有暂停中的计时 */
  function pauseAnotherDish() {
    var app = document.querySelector("#app")._vnode.component.proxy;
    app.timers.push({ recipeId: "tomato_egg", stepIndex: 1, remainingSeconds: 30, status: "paused" });
  }
}

/* 分别核对两个入口，测试过程中所有请求均由临时浏览器拦截 */
async function verifyCreation(browser, serveLocal, loaded) {
  await checkComputer(browser, serveLocal, loaded);
  await checkPartialImport(browser, serveLocal, loaded);
  await checkPhone(browser, serveLocal, loaded);
  await checkImportPreference(browser, serveLocal, loaded);
}

module.exports = verifyCreation;
