/* 用本机浏览器在隔离环境中检查移动端交互和离线中文识别 */
const playwright = require("playwright-core");
const checkUpdatePage = require("./tests/mobile/verify_updates");
const checkCloud = require("./tests/mobile/verify_cloud");
const verifyPermissions = require("./tests/mobile/verify_permissions");
const verifyStudioMobile = require("./tests/mobile/verify_studio_mobile");
const verifyCreation = require("./tests/mobile/verify_creation");
const verifyJournal = require("./tests/mobile/verify_journal");
const verifyMarkdown = require("./tests/mobile/verify_markdown");
const verifyKitchenSync = require("./tests/mobile/verify_kitchen_sync");
const verifyCookingPlanMobile = require("./tests/mobile/verify_cooking_plan");
const verifyKitchenFlow = require("./tests/mobile/verify_kitchen_flow");
const verifyIndependent = require("./tests/mobile/verify_independent");
const verifyInbox = require("./tests/mobile/verify_inbox");
const verifyReleaseFixes = require("./tests/mobile/verify_release_fixes");
const verifyFoodData = require("./tests/mobile/verify_food_data");
const verifyTransitions = require("./tests/mobile/verify_transitions");
const assert = require("node:assert/strict");
const path = require("node:path");
const folder = path.resolve(__dirname, "../frontend");
const browserChannel = process.env.RECIPE_BROWSER || "msedge";
// 普通页面交互最多等待的毫秒数，定位等长任务单独设定
const timeoutMs = 15000;
const errors = [];

/* 浏览器测试从项目目录读取文件，在线接口返回离线状态 */
async function serveLocal(route) {
  const url = new URL(route.request().url());
  if (url.hostname !== "localhost" || url.pathname.startsWith("/api/")) {
    await route.fulfill({ status: 503, json: { error: "离线测试" } });
    return;
  }
  const file = path.join(folder, url.pathname);
  await route.fulfill({ path: file });
}

/* 保存页面异常，测试结束时一起报告 */
function collectError(error) {
  errors.push(error.message);
}

/* 等候 Vue 和公开库都已就绪 */
function loaded() {
  const root = document.querySelector("#app");
  return root._vnode && root._vnode.component.proxy.loadedLibraries === 2;
}

/* 顶栏最后一项应为本地日期和分钟，不能挡住旁边的快捷入口 */
async function checkClockPosition(page) {
  const clock = page.locator(".van-nav-bar__right > time:last-child");
  const box = await clock.boundingBox();
  const lastButton = await page.locator(".van-nav-bar__right button").last().boundingBox();
  const bar = await page.locator(".van-nav-bar__content").boundingBox();
  assert.ok(lastButton.x + lastButton.width <= box.x, "顶栏时间遮挡了快捷入口");
  assert.ok(box.x + box.width <= bar.x + bar.width, "顶栏时间超出屏幕");
  assert.match(await clock.locator("span").innerText(), /^\d{2}\/\d{2}$/);
  assert.match(await clock.locator("strong").innerText(), /^\d{2}:\d{2}$/);
}

/* 模拟从后台返回，沿用应用的校时事件 */
function resumeHeaderClock() {
  document.dispatchEvent(new Event("visibilitychange"));
}

/* 使用独立浏览器时钟验证跨年和后台恢复，不改变设备时间或后续计时测试 */
async function checkHeaderClock(browser) {
  const page = await browser.newPage({ timezoneId: "Asia/Shanghai", viewport: { width: 360, height: 800 } });
  await page.route("**/*", serveLocal);
  await page.clock.install({ time: new Date("2026-12-31T23:59:30+08:00") });
  await page.goto("http://localhost/index.html");
  await page.waitForFunction(loaded);
  const clock = page.locator(".nav-clock");
  assert.equal(await clock.getAttribute("aria-label"), "12/31 23:59");
  await page.clock.fastForward(31000);
  assert.equal(await clock.getAttribute("aria-label"), "01/01 00:00");
  await page.clock.setFixedTime(new Date("2027-01-01T08:05:29+08:00"));
  await page.evaluate(resumeHeaderClock);
  assert.equal(await clock.getAttribute("aria-label"), "01/01 08:05");
  await page.close();
}

/* 在当前视口检查首页没有超出手机屏幕 */
async function checkWidth(page, width) {
  await page.setViewportSize({ width: width, height: 844 });
  await checkClockPosition(page);
  const card = await page.locator(".daily-dish").boundingBox();
  assert.ok(card.x >= 0 && card.x + card.width <= width, "推荐卡超出屏幕");
  const photo = await page.locator(".daily-photo").boundingBox();
  const caption = await page.locator(".daily-reasons").boundingBox();
  const change = await page.getByLabel("换一道推荐").boundingBox();
  const start = await page.locator(".start-dish").boundingBox();
  assert.ok(change.y + change.height <= photo.y, "换一道应在菜图上方的标题旁");
  assert.ok(start.y >= photo.y + photo.height, "看做法应在菜图下方");
  assert.ok(start.y + start.height <= caption.y, "看做法应在口味说明上方");
  assert.ok(change.height >= 42 && start.height >= 42, "首页按钮需要保留原来的触摸范围");
}

/* 列表收起时，左滑操作的颜色必须完全退到裁切边缘之外 */
async function checkSwipeEdge(page) {
  const cell = page.locator(".recipe-swipe-card .van-swipe-cell").first();
  const bounds = await cell.boundingBox();
  const button = await cell.locator(".van-swipe-cell__right button").first().boundingBox();
  assert.ok(button.x >= bounds.x + bounds.width + 1, "隐藏的编辑按钮露出了边线");
}

/* 手机滚动的是整页，桌面预览只滚动内容区 */
function scrollContent(offset) {
  const content = document.querySelector(".page-scroll-area");
  if (getComputedStyle(content).overflowY === "auto") {
    content.scrollTop = offset;
  } else {
    document.scrollingElement.scrollTop = offset;
  }
}

/* 五个栏目共用品牌和快捷入口，滚动时顶栏仍在原来的位置 */
async function checkPageHeading(page) {
  await checkClockPosition(page);
  const bar = page.locator(".app-header");
  const brand = bar.locator(".nav-brand-trigger");
  const timer = bar.getByLabel("打开计时器");
  const left = await brand.boundingBox();
  const right = await timer.boundingBox();
  assert.equal(await brand.innerText(), "饭事有谱");
  assert.equal(await bar.locator(".van-nav-bar__title").innerText(), "");
  assert.ok(await bar.locator(".user-pill-trigger").isVisible());
  assert.ok(left.x + left.width < right.x, "品牌文字与计时器重叠");
  await page.evaluate(scrollContent, 180);
  const fixed = await bar.boundingBox();
  assert.equal(fixed.y, 0, "滚动后公共顶栏应贴在屏幕顶部");
  await page.evaluate(scrollContent, 0);
}

/* 在不同屏宽下检查各栏目、设置和返回路径 */
async function checkHeaderNavigation(page, width) {
  await page.setViewportSize({ width: width, height: 956 });
  const tabs = page.locator(".van-tabbar-item");
  await checkPageHeading(page);
  await checkSwipeEdge(page);
  for (const index of [1, 2, 3]) {
    await tabs.nth(index).click();
    await checkPageHeading(page);
  }
  await page.locator(".user-pill-trigger").click();
  await checkPageHeading(page);
  await page.getByLabel("个人信息设置", { exact: true }).click();
  await checkPageHeading(page);
  await page.locator(".settings-menu").getByText("个人资料与厨房").click();
  await page.locator(".nav-back-trigger").click();
  await page.getByLabel("关闭个人弹窗").click();
  await page.locator(".profile-main-view").waitFor();
  await tabs.first().click();
}

/* 依次模拟定位总开关、拒绝授权和正常获取大致位置 */
function setLocationScenario(scenario) {
  /* 表示设备运行 Android 版本 */
  function platform() {
    return "android";
  }

  /* 本场景只接入城市定位插件 */
  function available(name) {
    return name === "CityLocation";
  }

  /* 使用内置城市中心坐标检查匹配结果 */
  function cityPosition() {
    return { coords: { latitude: 36.6512, longitude: 117.1201 } };
  }

  /* 模拟手机迟迟不回调，保留一次迟到的结果以验证手选城市不会被覆盖 */
  function waitForFix(resolve) {
    window.finishCityLookup = resolve;
  }

  /* 记录页面有没有通知手机停止定位 */
  function cancel() {
    window.cancelledCityLookup = true;
  }

  /* 按选定的场景返回坐标或定位错误 */
  async function locate() {
    if (scenario === "DELAY") {
      window.cancelledCityLookup = false;
      return new Promise(waitForFix);
    }
    if (scenario === "OK") {
      return cityPosition();
    }
    const error = new Error("请开启定位");
    error.code = scenario;
    throw error;
  }

  window.Capacitor = {
    getPlatform: platform,
    isPluginAvailable: available,
    Plugins: { CityLocation: { locate: locate, openSettings: cityPosition, cancel: cancel } }
  };
}

/* 已经选好城市后才拿到另一座城市的坐标 */
function finishLateLookup() {
  window.finishCityLookup({ coords: { latitude: 36.6512, longitude: 117.1201 } });
  return window.cancelledCityLookup;
}

/* 用户可以主动取消或改用手选，系统没有响应时页面也能自动恢复 */
async function verifyCityWait(page, locate) {
  await page.evaluate(setLocationScenario, "DELAY");
  await locate.click();
  await page.getByText("取消定位", { exact: true }).click();
  assert.equal(await page.evaluate(finishLateLookup), true);
  await locate.click();
  await page.getByText("手动选择省市", { exact: true }).click();
  await page.getByPlaceholder("快速搜省份或城市，如 成都 / 广东").fill("成都");
  await page.locator(".profile-region-picker-box button").filter({ hasText: "成都市" }).click();
  assert.equal(await page.evaluate(finishLateLookup), true);
  const city = page.locator(".profile-region-main");
  await city.filter({ hasText: "成都市" }).waitFor();
  await locate.click();
  await page.locator(".van-toast--bottom").filter({ hasText: "暂时没收到位置" }).waitFor({ timeout: 17000 });
  assert.equal(await page.evaluate(finishLateLookup), true);
  assert.match(await city.innerText(), /成都市/);
}

/* 检查系统设置返回、手动选择和两个保存入口 */
async function checkProfileSettings(page) {
  await page.locator(".van-tabbar-item").filter({ hasText: "我的" }).click();
  const settings = page.getByLabel("个人信息设置", { exact: true });
  const locate = page.getByText("一键定位当前地区", { exact: true });
  const main = page.locator(".profile-main-view");
  await settings.click();
  await page.locator(".settings-menu").getByText("个人资料与厨房").click();
  await page.evaluate(setLocationScenario, "DENIED");
  await locate.click();
  await page.locator(".van-dialog").getByText("重新申请").click();
  await page.locator(".profile-region-picker-box").waitFor();
  await page.evaluate(setLocationScenario, "APP_SETTINGS");
  await locate.click();
  await page.locator(".van-dialog").getByText("手动选择").click();
  await page.locator(".profile-region-picker-box").waitFor();
  await page.evaluate(setLocationScenario, "LOCATION_SETTINGS");
  await locate.click();
  await page.locator(".van-dialog").getByText("去设置").click();
  await page.locator(".profile-region-main").filter({ hasText: "济南市" }).waitFor();
  await verifyCityWait(page, locate);
  await page.getByPlaceholder("给自己起个好听的昵称").fill("联调厨房");
  await page.locator(".nav-save-pill").click();
  await page.locator(".profile-sheet").waitFor({ state: "hidden" });
  await main.waitFor();
  assert.equal(await page.locator(".profile-hero-name").innerText(), "联调厨房");
  await settings.click();
  await page.locator(".settings-menu").getByText("个人资料与厨房").click();
  await page.evaluate(setLocationScenario, "OK");
  await locate.click();
  await page.getByText("保存个人设置", { exact: true }).click();
  await page.locator(".profile-sheet").waitFor({ state: "hidden" });
  await main.waitFor();
  await page.reload();
  await page.waitForFunction(loaded);
}

/* 确认滑条文字也能表达完整的选区，读屏时可以逐项确认 */
async function checkSpiceLabels(row, expected) {
  const selected = row.locator('.range-labels button[aria-pressed="true"]');
  assert.deepEqual(await selected.allTextContents(), expected);
}

/* 拖动左端点到中辣，右端点的重辣应该保持选中 */
async function dragSpiceHandle(page, row) {
  const track = row.locator(".range-track");
  await track.scrollIntoViewIfNeeded();
  const bounds = await track.boundingBox();
  const step = bounds.width / 3;
  const center = bounds.y + bounds.height / 2;
  await page.mouse.move(bounds.x + step, center);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 2 * step, center, { steps: 5 });
  await page.mouse.up();
  await checkSpiceLabels(row, ["中辣", "重辣"]);
}

/* 用触屏从右向左划，检查松手后能立即点击保存 */
async function swipeAndSaveTaste(page, spice, save) {
  const track = spice.locator(".range-track");
  await track.scrollIntoViewIfNeeded();
  const bounds = await track.boundingBox();
  const session = await page.context().newCDPSession(page);
  try {
    for (const index of [3, 2, 1]) {
      var type = "touchMove";
      if (index === 3) {
        type = "touchStart";
      }
      const point = {
        x: bounds.x + bounds.width * index / 3,
        y: bounds.y + bounds.height / 2
      };
      await session.send("Input.dispatchTouchEvent", { type: type, touchPoints: [point] });
    }
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await checkSpiceLabels(spice, ["微辣", "中辣", "重辣"]);
    await save.tap();
    await save.waitFor({ state: "hidden" });
  } finally {
    await session.detach();
  }
}

/* 在手机宽度下验证点按、拖动、取消和重启后的真实选择 */
async function checkTasteControls(page) {
  const profile = page.locator(".van-tabbar-item").filter({ hasText: "我的" });
  await profile.click();
  const panel = page.locator(".taste-panel");
  const spice = panel.locator('[data-group="spiceLevel"]');
  const stops = spice.locator(".range-labels button");
  const cancel = panel.getByText("取消", { exact: true });
  const save = panel.locator(".taste-save");
  await stops.nth(1).tap();
  await stops.nth(3).tap();
  await checkSpiceLabels(spice, ["微辣", "中辣", "重辣"]);
  await dragSpiceHandle(page, spice);
  await cancel.click();
  await checkSpiceLabels(spice, []);

  /* 叠选搭配、取消其中一个，再手动选取不同范围 */
  const presets = panel.locator(".taste-presets button");
  await presets.nth(1).click();
  await presets.nth(2).click();
  await checkSpiceLabels(spice, ["微辣", "中辣", "重辣"]);
  await presets.nth(2).click();
  await checkSpiceLabels(spice, ["微辣"]);
  await presets.nth(1).click();
  await checkSpiceLabels(spice, []);
  await swipeAndSaveTaste(page, spice, save);
  await page.reload();
  await page.waitForFunction(loaded);
  await profile.click();
  await checkSpiceLabels(spice, ["微辣", "中辣", "重辣"]);
  await spice.getByText("清除", { exact: true }).click();
  await checkSpiceLabels(spice, []);
  await cancel.click();
  await checkSpiceLabels(spice, ["微辣", "中辣", "重辣"]);
  const heading = panel.locator(".taste-heading");
  await heading.getByText("都喜欢").click();
  assert.equal(await panel.locator('.range-labels button[aria-pressed="true"]').count(), 16);
  await heading.getByText("清空").click();
  await save.click();
  await page.reload();
  await page.waitForFunction(loaded);
  await profile.click();
  assert.equal(await panel.locator('.range-labels button[aria-pressed="true"]').count(), 0);
  await page.locator(".van-tabbar-item").first().click();
}

/* 测量调料行的各个栏位，检查窄屏换行和图标是否对齐 */
function verifyDoseColumns(plan) {
  const selectors = [".dose-icon", ".dose-name", ".dose-weight", ".dose-spoons svg", ".dose-conversion"];
  for (const selector of selectors) {
    const positions = new Set();
    for (const element of plan.querySelectorAll(selector)) {
      const bounds = element.getBoundingClientRect();
      var edge = bounds.left;
      if (selector === ".dose-weight" || selector === ".dose-conversion") {
        edge = bounds.right;
      }
      positions.add(Math.round(edge));
      if (selector === ".dose-conversion" && bounds.height > 22) {
        return "勺数换行";
      }
    }
    if (positions.size !== 1) {
      return selector;
    }
  }
  return "对齐";
}

/* 搜索番茄炒蛋，确认调味顺序可以跳到加盐加糖的步骤 */
async function checkSeasoningPlan(page) {
  const search = page.locator("#home-recipe-search");
  await search.fill("番茄炒蛋");
  await page.locator(".start-dish").click();
  const plan = page.locator(".seasoning-plan");
  const rows = plan.locator("button");
  assert.equal(await rows.count(), 5);
  for (const width of [320, 360, 375, 390, 412, 440]) {
    await page.setViewportSize({ width: width, height: 915 });
    assert.equal(await plan.evaluate(verifyDoseColumns), "对齐", "屏幕宽度 " + width);
  }
  assert.match(await rows.first().innerText(), /食盐\s*1 克/);
  await page.locator(".serving-actions .van-stepper__plus").click();
  await page.locator(".serving-actions .van-stepper__plus").click();
  assert.match(await rows.nth(2).innerText(), /下番茄前/);
  assert.match(await rows.nth(3).innerText(), /食盐\s*6 克/);
  await rows.nth(3).click();
  const action = await page.locator(".cook-action").innerText();
  assert.match(action, /冒红汁.*食盐 6 克.*白糖 10 克/);
  await page.getByText("专注跟做", { exact: true }).click();
  assert.equal(await page.locator(".focus-copy").innerText(), action);
  await page.getByText("‹ 返回菜谱").click();
  await page.reload();
  await page.waitForFunction(loaded);
}

/* 在隔离手机页面核对新菜入口、调料跳转和手动换份量 */
async function checkModernRecipes(page) {
  await page.locator(".catalog-filters").waitFor();
  assert.equal(await page.locator(".home-library-tabs-wrap").count(), 0);
  assert.equal(await page.getByText("古籍档案").count(), 0);
  await page.locator(".quick-tabs").getByText("新菜", { exact: true }).click();
  await page.locator("#home-recipe-search").fill("西芹炒虾仁");
  await page.locator(".daily-content h2").filter({ hasText: "西芹炒虾仁" }).waitFor();
  await page.locator(".start-dish").click();
  const seasoning = page.locator(".seasoning-plan button").filter({ hasText: "食盐" });
  assert.equal(await seasoning.count(), 2);
  await page.locator(".serving-actions .van-stepper__plus").click();
  await page.locator(".serving-actions .van-stepper__plus").click();
  assert.match(await seasoning.first().innerText(), /食盐\s*1.2 克/);
  assert.match(await seasoning.last().innerText(), /食盐\s*2 克/);
  await seasoning.last().click();
  await page.locator(".cook-action").filter({ hasText: "食盐 2 克" }).waitFor();
  await page.getByText("专注跟做", { exact: true }).click();
  await page.locator(".focus-copy").filter({ hasText: "食盐 2 克" }).waitFor();
  await page.reload();
  await page.waitForFunction(loaded);
}

/* 从全库搜索到标记两种偏好，再检查重启和切换推荐方式后清单仍可使用 */
async function checkDishPreferences(browser) {
  const page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 800 } });
  page.setDefaultTimeout(10000);
  await page.route("**/*", serveLocal);
  await page.goto("http://localhost/index.html");
  await page.waitForFunction(loaded);
  const search = page.locator("#home-recipe-search");
  await search.fill("回锅肉");
  await page.locator(".recipe-row-title").getByText("回锅肉【蒜苗版】", { exact: true }).waitFor();
  assert.equal(await page.locator(".recipe-row-title").count(), 6);
  assert.equal(await page.locator(".recipe-review").count(), 0);
  await search.fill("蒜苗回锅肉");
  await page.locator(".recipe-row-title").getByText("回锅肉【蒜苗版】", { exact: true }).waitFor();
  assert.equal(await page.locator(".recipe-row-title").count(), 1);
  await search.fill("西芹炒虾仁");
  await page.locator(".daily-content h2").filter({ hasText: "西芹炒虾仁" }).waitFor();
  await page.locator(".start-dish").click();
  const cooked = page.locator(".cooked-action");
  await cooked.click();
  await cooked.filter({ hasText: "做过 1 次" }).waitFor();
  await cooked.click();
  await page.locator(".history-entry").filter({ hasText: "西芹炒虾仁" }).waitFor();
  assert.equal(await page.locator(".history-entry").count(), 1);
  await page.getByLabel("关闭个人弹窗").click();
  await page.getByLabel("个人信息设置", { exact: true }).click();
  await page.getByRole("button", { name: "初始推荐" }).click();
  await page.reload();
  await page.waitForFunction(loaded);
  await page.locator(".van-tabbar-item").last().click();
  await page.getByLabel("个人信息设置", { exact: true }).click();
  const mode = page.getByRole("button", { name: "初始推荐" });
  assert.equal(await mode.getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: "跟随喜好" }).click();
  await page.getByLabel("关闭个人弹窗").click();
  await page.locator(".van-tabbar-item").first().click();
  await page.locator(".quick-tabs").getByText("新菜").click();
  await page.locator(".personal-filters").getByText("做过").click();
  await page.locator(".recipe-row-title").getByText("西芹炒虾仁").waitFor();
  assert.equal(await page.locator(".recipe-row-title").count(), 1);
  assert.match(await page.locator(".cooked-summary").innerText(), /做过 1 次/);
  await page.locator(".catalog-category").click();
  await page.locator(".catalog-categories").getByText("饮品").click();
  await page.getByText("清除筛选", { exact: true }).click();
  await page.locator(".pick-ribbon").first().waitFor();
  await page.close();
}

/* 模拟从冰箱反查到加入菜单，验证日常操作入口 */
async function checkKitchen(page) {
  await page.getByText("我的冰箱", { exact: true }).click();
  for (const food of ["西红柿", "鸡蛋"]) {
    await page.getByPlaceholder("食材名称").fill(food);
    await page.getByText("存入", { exact: true }).click();
  }
  await page.getByText("用现有食材找菜").click();
  await page.locator("#home-recipe-search").fill("我有番茄和鸡蛋，20分钟内，不吃辣");
  await page.locator(".daily-content h2").filter({ hasText: /番茄|西红柿/ }).waitFor();
  await page.locator(".start-dish").click();
  await page.getByText("＋ 加菜单").click();
  await page.getByText("到所选日期").click();
  await page.getByText("为每个空白日推荐一道菜").click();
  await page.locator(".kitchen-panel .van-tab").nth(2).click();
  await page.locator(".purchase input").first().check();
  await page.locator(".kitchen-panel .van-popup__close-icon").first().click();
  await page.getByText("专注跟做").click();
  await checkMotionControls(page);
  await page.getByText("‹ 返回菜谱").click();
}

/* 确认视频已解码并进入播放，避免只检查到封面图 */
function filmPlaying() {
  const movie = document.querySelector(".focus-screen video");
  return movie && movie.videoWidth > 0 && !movie.paused && movie.currentTime > 0.1;
}

/* 检查暂停状态下的切镜头、半速播放以及和实际灶台计时的隔离 */
async function checkMotionControls(page) {
  const focus = page.locator(".focus-screen");
  await page.waitForFunction(filmPlaying);
  // 两份做法打蛋都用一克盐，快手版整道菜少一克盐
  const name = await focus.locator(".focus-caption").innerText();
  var fullLabel = "整道菜 6 项";
  var saltTotal = /食盐\s*4 g/;
  if (name.includes("番茄炒蛋【快手版】")) {
    fullLabel = "整道菜 4 项";
    saltTotal = /食盐\s*3 g/;
  }
  const amounts = focus.locator(".film-food");
  assert.match(await focus.locator(".step-additions").innerText(), /食盐\s*1 克/);
  assert.match(await amounts.innerText(), /食盐\s*1 g/);
  await amounts.getByText(fullLabel).click();
  assert.match(await amounts.innerText(), saltTotal);
  await amounts.getByText("收起用量").click();
  const film = focus.locator(".film-controls");
  await film.getByText("暂停", { exact: true }).click();
  await focus.getByText("俯视", { exact: true }).click();
  await page.waitForFunction(topFrameReady);
  await film.getByText("半速看").click();
  await film.getByText("播放", { exact: true }).click();
  await page.waitForFunction(filmPlaying);
  const video = focus.locator("video");
  const speed = await video.evaluate(readSpeed);
  assert.equal(speed, 0.5);
  await film.getByText("重播").click();
  assert.equal(await focus.locator(".focus-timer").count(), 0);
  await focus.locator(".focus-footer .van-button").last().click();
  await focus.locator(".film-fire").waitFor();
  await focus.getByText("火候口诀", { exact: true }).waitFor();
  await focus.locator(".focus-footer .van-button").last().click();
  await focus.locator(".focus-timer").waitFor();
  await focus.locator(".film-controls").getByText("暂停", { exact: true }).click();
  const timer = focus.locator(".focus-timer");
  await timer.getByText("暂停", { exact: true }).waitFor();
  await timer.getByText("重置", { exact: true }).click();
}

/* 俯视视频必须定位到暂停时刻，不能在切换后从头播放 */
function topFrameReady() {
  const movie = document.querySelector(".focus-screen video");
  if (!movie || !movie.poster.endsWith("_top.webp")) {
    return false;
  }
  return movie.paused && movie.readyState >= 2 && movie.currentTime > 0;
}

/* 读取浏览器视频元素的真实播放速度 */
function readSpeed(movie) {
  return movie.playbackRate;
}

/* 在实际菜谱页检查中文标题、备料勾选、笔记和返回操作 */
async function checkRecipeBook(page) {
  const widthList = [320, 390, 440];
  for (const width of widthList) {
    await page.setViewportSize({ width: width, height: 956 });
    const photo = await page.locator(".dish-photo").boundingBox();
    assert.ok(photo.x >= 0 && photo.x + photo.width <= width + 1, "成品照片超出手机屏幕");
  }

  await page.locator(".pencil-note").click();
  await page.getByLabel("我的下厨笔记").fill("下次留点汤拌饭");
  await page.getByText("记下了").click();
  await page.locator(".utensil-row .van-checkbox").first().click();
  await page.locator(".utensil-row.is-checked").first().waitFor();
  await page.locator(".prep-hint button").click();
  await page.locator(".step-picker").waitFor();

  /* 重新打开页面后，只有对应的菜谱能读到这条笔记 */
  await page.reload();
  await page.waitForFunction(loaded);
  await page.locator("#home-recipe-search").fill("我有番茄和鸡蛋，20分钟内，不吃辣");
  await page.locator(".start-dish").click();
  const note = await page.locator(".pencil-note").innerText();
  assert.equal(note.trim(), "下次留点汤拌饭");
  await page.getByLabel("返回上一页").click();
  await page.locator("#home-recipe-search").waitFor();
}

/* 为两道菜分别建立任务，暂停第一道，验证刷新后可恢复 */
function startCooking() {
  const page = document.querySelector("#app")._vnode.component.proxy;
  for (const recipe of page.recipes.slice(0, 2)) {
    page.handleOpenRecipe(recipe.id);
    for (let index = 0; index < recipe.steps.length; index = index + 1) {
      if (recipe.steps[index].timerSeconds > 0) {
        page.handleJumpToStep(index);
        page.handlePrimaryStepAction();
        break;
      }
    }
  }
  page.togglePause(page.timers[0]);
  return page.timers.length;
}

/* 让第二道菜的计时到点，检查是否影响暂停中的第一道菜 */
function checkSavedState() {
  const page = document.querySelector("#app")._vnode.component.proxy;
  page.timers[1].endsAt = Date.now() - 100;
  page.refreshTimers();
  const statuses = [page.timers[0].status, page.timers[1].status];
  return {
    timers: statuses,
    planned: page.weekMeals.length,
    checked: Object.keys(page.checks).length,
    stock: page.stock.length
  };
}

/* 生成固定的黑白文字测试样本，实际运行打包后的中文模型 */
async function checkOcr() {
  const page = document.querySelector("#app")._vnode.component.proxy;
  page.activeTab = "market";
  page.handleOpenScanPopup();
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 360;
  const drawing = canvas.getContext("2d");
  drawing.fillStyle = "white";
  drawing.fillRect(0, 0, 800, 360);
  drawing.fillStyle = "black";
  drawing.font = "60px Microsoft YaHei";
  drawing.fillText("西红柿", 50, 85);
  drawing.fillText("总价  12.50 元", 50, 185);
  drawing.fillText("净重  500 g", 50, 285);
  const response = await fetch(canvas.toDataURL());
  const picture = await response.blob();
  await page.handleScanFileChange({ target: { files: [picture] } });
  return [page.scanForm.priceYuan, page.scanForm.weightGrams, page.scanForm.ingredientId];
}

/* 复现旧编辑器存到本地的两步番茄炒蛋，再放一份用户改写过的版本 */
function storeOldTomatoExamples() {
  var dish = clonePlainData(RECIPES_DATA[1]);
  dish.id = "custom_old_tomato";
  dish.name = "番茄炒蛋";
  dish.isCustom = true;
  dish.ingredients = [
    { id: "tomato", name: "番茄", grams: 260, isMain: true },
    { id: "egg", name: "鲜鸡蛋", grams: 120, isMain: true },
    { id: "salt", name: "食盐", grams: 3, isMain: false }
  ];
  dish.steps = [
    { title: "备料切配", heat: "常温备料", action: "洗净并切好主要食材。", timerSeconds: 0 },
    { title: "下锅翻炒", heat: "中大火", action: "热油下锅翻炒均匀调味出锅。", timerSeconds: 90 }
  ];
  var personal = clonePlainData(dish);
  personal.id = "custom_personal_tomato";
  personal.steps[0].action = "我的做法是先去皮。";
  saveUserRecipesList([dish, personal]);
}

/* 重载后检查存储内容，确保不会重复加油或覆盖手写步骤 */
function readTomatoExamples() {
  var dishes = readStoredJson(STORAGE_KEYS.recipes);
  return [dishes[0].id, dishes[0].ingredients.length, dishes[1].steps[0].action];
}

/* 直接检查专注模式里的第 2/2 步，不能只验证食材表有三克盐 */
async function checkOldTomatoRecipe(page) {
  await page.evaluate(storeOldTomatoExamples);
  await page.reload();
  await page.waitForFunction(loaded);
  await page.locator(".van-tabbar-item").filter({ hasText: "烹饪" }).click();
  await page.getByText("专注跟做", { exact: true }).click();
  const focus = page.locator(".focus-screen");
  const copy = focus.locator(".focus-copy");
  assert.match(await copy.innerText(), /鸡蛋.*食盐 1 克/);
  await focus.locator(".focus-footer .van-button").last().click();
  assert.match(await focus.locator(".focus-caption").innerText(), /番茄炒蛋.*2.*2/);
  assert.match(await copy.innerText(), /冒红汁时.*食盐 2 克/);
  assert.match(await focus.locator(".step-additions").innerText(), /食盐\s*2 克/);
  await focus.getByText("整道菜 4 项").click();
  assert.match(await focus.locator(".film-food").innerText(), /食盐\s*3 g/);
  await page.reload();
  await page.waitForFunction(loaded);
  const saved = await page.evaluate(readTomatoExamples);
  assert.deepEqual(saved, ["custom_old_tomato", 4, "我的做法是先去皮。"]);
}

/* 使用临时浏览器配置，避免读写实际用户的厨房数据 */
async function verifyMobile() {
  const browser = await playwright.chromium.launch({ channel: browserChannel, headless: true });
  try {
    await verifyInbox(browser, serveLocal, loaded);
    await verifyReleaseFixes(browser, serveLocal, loaded);
    await verifyFoodData(browser, serveLocal, loaded);
    await verifyTransitions(browser, serveLocal, loaded);
    const page = await browser.newPage({ hasTouch: true, isMobile: true });
    page.on("pageerror", collectError);
    page.setDefaultTimeout(timeoutMs);
    await page.route("**/*", serveLocal);
    await page.goto("http://localhost/index.html");
    await page.waitForFunction(loaded);
    for (const width of [320, 360, 390, 430, 440]) {
      await checkWidth(page, width);
    }
    await checkHeaderClock(browser);
    await verifyKitchenFlow(browser, serveLocal, loaded);
    await verifyIndependent(browser, serveLocal, loaded);
    await verifyCookingPlanMobile(browser, serveLocal, loaded);
    await checkDishPreferences(browser);
    await checkHeaderNavigation(page, 320);
    await checkHeaderNavigation(page, 440);
    await checkCloud(page);
    await page.waitForFunction(loaded);
    await verifyPermissions(page);
    await page.waitForFunction(loaded);
    await checkProfileSettings(page);
    await checkTasteControls(page);
    await checkSeasoningPlan(page);
    await checkModernRecipes(page);
    await checkKitchen(page);
    await checkRecipeBook(page);
    assert.equal(await page.evaluate(startCooking), 2);
    await page.reload();
    await page.waitForFunction(loaded);
    const state = await page.evaluate(checkSavedState);
    assert.deepEqual(state.timers, ["paused", "finished"]);
    assert.equal(state.planned, 7);
    assert.equal(state.checked, 1);
    assert.equal(state.stock, 2);
    assert.deepEqual(await page.evaluate(checkOcr), [12.5, 500, "tomato"]);
    await checkOldTomatoRecipe(page);
    await checkUpdatePage(page);
    await page.reload();
    await page.waitForFunction(loaded);
    await verifyKitchenSync(page);
    await verifyStudioMobile(browser, serveLocal, loaded);
    await verifyJournal(browser, serveLocal, loaded);
    await verifyMarkdown(browser, serveLocal, loaded);
    await verifyCreation(browser, serveLocal, loaded);
    assert.deepEqual(errors, []);
    console.log("MOBILE_TESTS_PASSED");
  } finally {
    await browser.close();
  }
}

/* 报告失败步骤并返回非零退出码 */
function reportFailure(error) {
  console.error(error, errors);
  process.exitCode = 1;
}

verifyMobile().catch(reportFailure);
