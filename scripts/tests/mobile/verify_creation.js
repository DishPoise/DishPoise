/* 通过浏览器里的模拟接口测试自创页，不需要安装模型或购买额度 */
const assert = require("node:assert/strict");
const verifyFoodPicker = require("./verify_food_picker");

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

/* 模拟手机平台，不加载原生存储或定位插件 */
function simulatePhone() {
  /* 返回当前模拟平台 */
  function platform() {
    return "android";
  }

  /* 本场景只用网页接口 */
  function available() {
    return false;
  }

  window.Capacitor = { getPlatform: platform, isPluginAvailable: available };
}

/* 登录凭据只发给隔离浏览器里的模拟账号服务 */
async function mockLogin(route) {
  var body = route.request().postDataJSON();
  var user = { id: "local-test", email: body.email, user_metadata: { nickname: "小葱" } };
  var session = {
    access_token: "sample-login", refresh_token: "sample-refresh",
    token_type: "bearer", expires_in: 3600, user: user
  };
  await route.fulfill({ json: session });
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

/* 只选一种食材也能生成，主动取消口味后回到不限 */
async function checkFreeChoice(browser, serveLocal, loaded) {
  const page = await openCreation(browser, serveLocal, loaded, false);
  const form = page.locator(".creation-form");
  const requests = [];
  await page.getByLabel("移除香菇").click();
  const mild = form.getByText("清淡", { exact: true });
  await mild.click();
  await mild.click();
  await form.getByLabel("生成后自动加入教程").click();

  /* 模拟只使用鸡蛋和基础调料的配方 */
  async function eggOnly(route) {
    requests.push(route.request().postDataJSON());
    const dish = eggRecipe("");
    dish.name = "家常炒蛋";
    dish.steps[0].action = "【鸡蛋 2 个】加【盐 1 克】打散。";
    dish.steps[2].action = "倒回鸡蛋，轻推到完全凝固。";
    dish.steps[2].timerSeconds = 30;
    await route.fulfill({ json: dish });
  }

  await page.route("**/api/v1/ai/create-recipe", eggOnly);
  for (const width of [320, 390, 440]) {
    await page.setViewportSize({ width: width, height: 750 });
    const first = await form.locator(".creation-bar .row-action").boundingBox();
    const last = await form.locator(".creation-bar .creation-submit").boundingBox();
    assert.ok(first.x >= 16 && Math.abs(first.x - (width - last.x - last.width)) < 1);
  }
  await form.getByText("生成一道菜").click();
  await form.getByText(/自由搭配 · 2 人份/).waitFor();
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].ingredients, ["鸡蛋"]);
  assert.deepEqual(requests[0].flavors, []);
  assert.equal(requests[0].cuisine, "");
  await page.close();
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
  await page.getByLabel("移除香菇").click();
  await page.getByLabel("移除鸡蛋").click();
  await generate.click();
  await page.locator(".van-toast--bottom").filter({ hasText: "先加一种想吃的食材" }).waitFor();
  assert.equal(calls.length, 0);
  await page.getByLabel("输入食材").fill("香菇，鸡蛋");
  await target.getByText("加入", { exact: true }).click();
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
  await page.locator(".van-toast--bottom").filter({ hasText: "已停止等待" }).waitFor();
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

/* 手机用户登录后直接生成，网络异常或次数用完时不会自动重试 */
async function checkPhone(browser, serveLocal, loaded) {
  var page = await openCreation(browser, serveLocal, loaded, true);
  var target = page.locator(".creation-form");
  var generate = target.locator(".creation-bar .creation-submit");
  var calls = 0;
  var checks = 0;
  var unlimited = false;
  var remaining = 5;

  /* 只有生成请求使用调用次数，登录和余量查询不计入 */
  async function cloudResponse(route) {
    var request = route.request();
    assert.equal(request.headers().authorization, "Bearer sample-login");
    var body = request.postDataJSON();
    if (body.operation === "quota") {
      checks = checks + 1;
      if (unlimited) {
        await route.fulfill({ json: { remaining: 0, unlimited: true } });
        return;
      }
      await route.fulfill({ json: { remaining: remaining } });
      return;
    }
    assert.deepEqual(body.ingredients, ["香菇", "鸡蛋"]);
    assert.deepEqual(body.flavors, []);
    assert.equal(body.cuisine, "");
    assert.match(body.idea, /菜系和口味不限/);
    assert.equal(body.messages, undefined);
    assert.equal(body.key, undefined);
    calls = calls + 1;
    if (calls === 2) {
      await route.fulfill({ status: 429, json: { error: "project_limit", remaining: 0 } });
      return;
    }
    if (calls === 1) {
      await route.fulfill({ status: 502, json: { error: "invalid" } });
      return;
    }
    if (unlimited) {
      await route.fulfill({ json: { recipe: eggRecipe("家常"), remaining: 0, unlimited: true } });
      return;
    }
    await route.fulfill({ json: { recipe: eggRecipe("家常"), remaining: 4 } });
  }

  await page.route("**/auth/v1/token**", mockLogin);
  await page.route("**/functions/v1/create-recipe", cloudResponse);
  assert.equal(await target.locator("input[type=password]").count(), 0);
  await target.getByText("登录后创作").click();
  assert.equal(calls, 0);
  assert.equal(checks, 0);
  await page.locator(".login-fields input").first().fill("chive");
  await page.locator(".login-fields input[type=password]").fill("sample-password");
  await page.locator(".login-actions button").click();
  await target.getByText(/今天还可创作 5 道/).waitFor();
  assert.equal(checks, 1);
  assert.equal(calls, 0);

  // 多选时先核对最新余量，额度不足或取消确认都不应发起模型请求
  const cantonese = target.getByText("粤菜", { exact: true });
  const jiangsu = target.getByText("苏菜", { exact: true });
  await cantonese.click();
  await jiangsu.click();
  remaining = 1;
  await generate.click();
  await target.getByText(/请减少菜系/).waitFor();
  assert.equal(calls, 0);
  remaining = 5;
  await generate.click();
  const dialog = page.locator(".van-dialog");
  await dialog.getByText(/本次最多用 2 次/).waitFor();
  await dialog.getByText("重新选择").click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(calls, 0);
  await cantonese.click();
  await jiangsu.click();
  await generate.click();
  await target.getByText(/这次不扣次数/).waitFor();
  assert.equal(calls, 1);
  await generate.click();
  await target.getByText(/今天的名额已用完/).waitFor();
  assert.equal(calls, 2);
  assert.equal((await page.evaluate(tutorialIds)).length, 0);

  // 模拟管理员开通后重新进入自创页，不依赖本机的旧状态
  unlimited = true;
  await page.locator(".van-tabbar-item").first().click();
  await page.locator(".van-tabbar-item").nth(1).click();
  await target.getByText("创作次数不限").waitFor();
  assert.equal(await target.getByText(/今天的名额已用完/).count(), 0);
  await cantonese.click();
  await jiangsu.click();
  await generate.click();
  await dialog.getByText(/创作次数不限，将依次请求 2 道/).waitFor();
  await dialog.getByText("重新选择").click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(calls, 2);
  await cantonese.click();
  await jiangsu.click();
  await generate.click();
  await page.locator(".dish-headline h1").filter({ hasText: "家常香菇炒蛋" }).waitFor();
  var ids = await page.evaluate(tutorialIds);
  assert.equal(ids.length, 1);
  await page.getByLabel("返回上一页").click();
  await target.getByText("创作次数不限").waitFor();
  await generate.click();
  await page.locator(".recipe-book").waitFor();
  assert.equal(calls, 3);
  assert.deepEqual(await page.evaluate(tutorialIds), ids);
  await page.getByText("专注跟做", { exact: true }).click();
  await page.locator(".focus-screen .focus-copy").waitFor();
  await page.reload();
  await page.waitForFunction(loaded);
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
  await page.locator(".van-toast--bottom").filter({ hasText: "教程未保存" }).waitFor();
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
  var picker = await openCreation(browser, serveLocal, loaded, false);
  await verifyFoodPicker(picker);
  await checkFreeChoice(browser, serveLocal, loaded);
  await checkComputer(browser, serveLocal, loaded);
  await checkPartialImport(browser, serveLocal, loaded);
  await checkPhone(browser, serveLocal, loaded);
  await checkImportPreference(browser, serveLocal, loaded);
}

module.exports = verifyCreation;
