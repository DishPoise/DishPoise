const assert = require("node:assert/strict");
const images = require("@napi-rs/canvas");
// 440 个 CSS 像素在这个倍率下会落到两列屏幕像素之间
const viewport = { width: 440, height: 956 };
const screenScale = 1.261;

/* 在测试页模拟安卓返回键，检查与点击灰色遮罩走的是同一条退出路径 */
function goBack() {
  document.querySelector("#app")._vnode.component.proxy.handleDeviceBack();
}

/* 打开动画结束后，截取静止时的遮罩 */
function sheetSettled() {
  const mask = document.elementFromPoint(60, 40);
  return mask.classList.contains("van-overlay") && mask.getAnimations().length === 0;
}

/* 按住遮罩时，不应触发按钮缩放或振动 */
function maskBounds() {
  const mask = document.elementFromPoint(60, 40);
  const box = mask.getBoundingClientRect();
  const coversWidth = box.left <= 0 && box.right >= window.innerWidth;
  const coversHeight = box.top <= 0 && box.bottom >= window.innerHeight;
  return coversWidth && coversHeight && !mask.classList.contains("is-pressed");
}

/* 布局宽度相同也可能因像素取整而露白，直接比较最右一列与内侧的实际颜色 */
async function checkMaskEdge(page) {
  const shot = await page.screenshot();
  const picture = await images.loadImage(shot);
  const surface = images.createCanvas(picture.width, picture.height);
  const context = surface.getContext("2d");
  context.drawImage(picture, 0, 0);
  // 最长的资料表会占屏幕的 88%，只采样上方始终露出的灰色区域
  const top = Math.floor(picture.height * 0.08);
  const strip = context.getImageData(picture.width - 10, top, 10, 1).data;
  assert.ok(strip[0] < 160, "应测量灰色遮罩的空白区域");
  assert.deepEqual(strip.slice(-4), strip.slice(0, 4), "遮罩最右侧出现亮线");
}

/* 修改后先取消退出，再确认放弃，原页面的数据必须保持不变 */
async function checkDrafts(page) {
  await page.getByText("新建菜谱", { exact: true }).click();
  const dish = page.getByPlaceholder("例如：家常红烧茄子");
  await dish.fill("家常蒸蛋");
  await page.evaluate(goBack);
  await page.locator(".van-dialog").getByText("继续编辑").click();
  await page.locator(".van-dialog").waitFor({ state: "hidden" });
  assert.equal(await dish.inputValue(), "家常蒸蛋");
  await page.locator(".van-popup__close-icon:visible").first().click();
  await page.locator(".van-dialog").getByText("放弃修改").click();
  await dish.waitFor({ state: "hidden" });
  await page.locator(".van-tabbar-item").last().click();
  const name = page.locator(".profile-hero-name");
  const original = await name.innerText();
  await page.getByLabel("个人信息设置", { exact: true }).click();
  await page.locator(".profile-sheet").waitFor();
  await page.waitForFunction(sheetSettled);
  await checkMaskEdge(page);
  await page.locator(".settings-menu").getByText("个人资料与厨房").click();
  const nickname = page.getByPlaceholder("给自己起个好听的昵称");
  await nickname.fill("临时昵称");
  await page.locator(".profile-sheet").waitFor();
  await page.mouse.move(60, 40);
  await page.mouse.down();
  assert.equal(await page.evaluate(maskBounds), true);
  await checkMaskEdge(page);
  await page.mouse.up();
  await page.locator(".van-dialog").getByText("继续编辑").click();
  await page.locator(".van-dialog").waitFor({ state: "hidden" });
  assert.equal(await nickname.inputValue(), "临时昵称");
  await page.evaluate(goBack);
  await page.locator(".van-dialog").getByText("放弃修改").click();
  await page.locator(".settings-menu").waitFor();
  assert.equal(await name.innerText(), original);
  await page.getByLabel("关闭个人弹窗").click();
  await page.locator(".profile-sheet").waitFor({ state: "hidden" });
}

/* 用访客厨房的测试副本核对恢复操作不会误删私房菜 */
function requestRestore() {
  const app = document.querySelector("#app")._vnode.component.proxy;
  const copy = clonePlainData(app.recipes[0]);
  copy.id = "custom_release_demo";
  copy.isCustom = true;
  app.recipes.unshift(copy);
  app.handleRestoreDefaultRecipes();
}

/* 给最后一步启动长计时，测试提前结束是否真的要本人确认 */
function startLastStep() {
  const app = document.querySelector("#app")._vnode.component.proxy;
  const dish = app.modernRecipes.find(hasTimer);
  app.handleOpenRecipe(dish.id);
  app.currentServings = 6;
  app.currentStepIndex = dish.steps.length - 1;
  app.handleTogglePrepChecked(dish.ingredients[0].id);
  app.handlePrimaryStepAction();
  return app.primaryStepButtonText;

  /* 留出足够时间，让慢速机器也能在计时结束前确认 */
  function hasTimer(recipe) {
    return recipe.steps[recipe.steps.length - 1].timerSeconds > 60;
  }
}

/* 查看记录与厨房的现有状态，避免只检查提示语 */
function mealState() {
  const app = document.querySelector("#app")._vnode.component.proxy;
  return [app.cookHistory.length, app.timers.length, app.currentStepIndex, app.currentServings,
    app.preparedCount, Boolean(app.dishIndex.custom_release_demo)];
}

/* 重复制作时不能沿用上一顿的人数、步骤和勾选 */
async function checkCooking(page) {
  await page.evaluate(requestRestore);
  await page.locator(".van-dialog").getByText("确认恢复").click();
  assert.equal(await page.evaluate(startLastStep), "提前出锅 · 记一笔");
  await page.locator(".cook-step-actions-row").getByText("提前出锅").click();
  await page.locator(".van-dialog").getByText("取消").click();
  await page.locator(".van-dialog").waitFor({ state: "hidden" });
  assert.deepEqual((await page.evaluate(mealState)).slice(0, 2), [0, 1]);
  await page.locator(".cook-step-actions-row").getByText("提前出锅").click();
  await page.locator(".van-dialog").getByText("提前出锅并记录", { exact: true }).click();
  await page.locator(".history-entry").first().waitFor();
  assert.deepEqual(await page.evaluate(mealState), [1, 0, 0, 2, 0, true]);
}

/* 模拟历史评价曾改变口味，同时保留用户手动设置的忌口 */
function setFeedback() {
  const app = document.querySelector("#app")._vnode.component.proxy;
  app.userTasteProfile.avoidIngredientIds = ["tomato"];
  app.userTasteProfile.hasFeedback = true;
  app.userTasteProfile.savory = 11;
  app.cookHistory[0].tasteEffect = { savory: -8 };
}

/* 从访客存档读取结果，确认清空操作重新打开应用后仍然有效 */
function readFeedback() {
  const profile = loadUserTasteProfile();
  return [profile.hasFeedback, profile.savory === DEFAULT_USER_TASTE_PROFILE.savory,
    profile.avoidIngredientIds.includes("tomato"), loadCookHistoryRecords().length];
}

/* 只向隔离页面写入虚构会话和厨房，模拟有缓存的手机断网重启 */
function prepareOffline() {
  const user = { id: "offline-demo", email: accountId("offline_demo"), user_metadata: {} };
  const session = {
    user: user, access_token: "offline-demo", refresh_token: "demo-refresh",
    token_type: "bearer", expires_at: Math.floor(Date.now() / 1000) + 3600
  };
  sessionStorage.setItem(CLOUD_ACCOUNT.sessionKey, JSON.stringify(session));
  const cache = startKitchenCache(null, false);
  cache.local.saved.push("steamed_bass");
  localStorage.setItem(KITCHEN_SYNC.key + user.id, JSON.stringify(cache));
}

/* 检查离线读取的是这个账号自己的收藏 */
function offlineReady() {
  const app = document.querySelector("#app")._vnode.component.proxy;
  return app.offlineKitchenOpen && app.kitchenEnabled && app.savedRecipeIds.includes("steamed_bass");
}

/* 手机没有独立搜谱服务时，帮选仍要返回一道符合要求的菜 */
function androidWithoutSearch() {
  /* 测试环境只模拟平台，禁止访问实际原生插件 */
  function platform() {
    return "android";
  }
  /* 让页面使用内置的离线逻辑 */
  function missingPlugin() {
    return false;
  }
  window.Capacitor = { getPlatform: platform, isPluginAvailable: missingPlugin };
}

/* 与已有移动端套件共用本地路由，所有操作都发生在临时浏览器上下文中 */
async function verifyReleaseFixes(browser, serveLocal, loaded) {
  const page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: viewport, deviceScaleFactor: screenScale });
  page.setDefaultTimeout(7500);
  await page.route("**/*", serveLocal);
  await page.goto("http://localhost/index.html");
  await page.waitForFunction(loaded);
  await checkDrafts(page);
  await checkCooking(page);
  await page.evaluate(setFeedback);
  await page.getByText("清空记录", { exact: true }).click();
  await page.locator(".van-dialog").getByText("确认清空").click();
  await page.locator(".history-entry").first().waitFor({ state: "detached" });
  assert.deepEqual(await page.evaluate(readFeedback), [false, true, true, 0]);
  await page.evaluate(prepareOffline);
  await page.addInitScript(androidWithoutSearch);
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForFunction(loaded);
  await page.waitForFunction(offlineReady);
  await page.locator("#home-recipe-search").fill("想吃回锅肉");
  await page.getByText("本机帮选", { exact: true }).click();
  await page.locator(".van-toast").filter({ hasText: "本机帮选 · 回锅肉" }).waitFor();
  await page.locator(".van-tabbar-item").nth(2).click();
  assert.equal(await page.locator(".market-tile").count(), 8);
  await page.getByText(/更多报价/).click();
  assert.equal(await page.locator(".market-tile").count(), 16);
  await page.close();
}

module.exports = verifyReleaseFixes;
