/* 在新的浏览器上下文中试配、保存和重新打开，避免影响原有厨房回归 */
const assert = require("node:assert/strict");

/* 检查面板底部按钮和选项不会超出屏幕 */
async function checkStudioWidth(page, panel) {
  for (var width of [320, 360, 390, 440]) {
    await page.setViewportSize({ width: width, height: 800 });
    var button = await panel.locator(".workbench-submit").boundingBox();
    assert.ok(button.x >= 0 && button.x + button.width <= width + 1);
    var body = panel.locator(".workbench-body");
    assert.ok(await body.evaluate(fitsPanel));
  }

  /* 用真实排版后的宽度检查横向溢出 */
  function fitsPanel(element) {
    return element.scrollWidth <= element.clientWidth + 1;
  }
}

/* 只读当前隔离页面中的私房菜，验证保存前后是否有重复记录 */
function privateDishes() {
  var result = [];
  for (var dish of loadUserRecipesList()) {
    if (dish.isCustom) {
      result.push(dish);
    }
  }
  return result;
}

/* 以当前选好的主料试配一道新菜，修改克数后复查调味顺序 */
async function verifyStudioMobile(browser, serveLocal, loaded) {
  var page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(10000);
  await page.route("**/*", serveLocal);
  await page.goto("http://localhost/index.html");
  await page.waitForFunction(loaded);
  var sheet = page.locator(".recipe-workbench:visible");
  await page.getByText("选食材和菜系", { exact: true }).click();
  await sheet.getByText("虾仁", { exact: true }).click();
  await sheet.getByText("鸡蛋", { exact: true }).click();
  await sheet.getByText("粤菜", { exact: true }).click();
  await checkStudioWidth(page, sheet);
  await sheet.locator(".workbench-submit").click();
  await page.locator(".daily-content h2").filter({ hasText: "滑蛋虾仁" }).waitFor();
  await page.locator(".van-tabbar-item").getByText("自创", { exact: true }).click();
  await page.getByText("离线试配", { exact: true }).click();
  await sheet.getByText("鱼香", { exact: true }).click();
  await sheet.getByText("盖饭", { exact: true }).click();
  await checkStudioWidth(page, sheet);
  var title = "鱼香西蓝花虾仁盖饭";
  assert.ok((await sheet.locator(".studio-preview").innerText()).includes(title));
  assert.equal((await page.evaluate(privateDishes)).length, 0);
  await sheet.getByText("编辑私房菜").click();
  var grams = page.locator(".editor-sub-row input[type=number]");
  await grams.first().fill("200");
  await page.getByText("保存菜谱", { exact: true }).click();
  await page.locator(".dish-headline h1").filter({ hasText: title }).waitFor();
  var seasonings = page.locator(".seasoning-plan");
  assert.match(await seasonings.innerText(), /泡红椒\s*12 克/);
  await page.locator(".serving-actions .van-stepper__plus").click();
  assert.match(await seasonings.innerText(), /泡红椒\s*18 克/);
  await page.reload();
  await page.waitForFunction(loaded);
  var saved = await page.evaluate(privateDishes);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].name, title);
  assert.equal(saved[0].steps[1].addGrams.broccoli, 200);
  assert.match(saved[0].steps[1].action, /西蓝花 200 克/);
  assert.ok(saved[0].steps[0].clips.length > 0);
  await page.close();
}

module.exports = verifyStudioMobile;
