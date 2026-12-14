const assert = require("node:assert/strict");

/* 在窄屏上核对查价、切换菜谱和自录价格，使用独立页面避免改动用户资料 */
async function verifyFoodData(browser, serveLocal, loaded) {
  const page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 720 } });
  page.setDefaultTimeout(9000);
  await page.route("**/*", serveLocal);
  await page.goto("http://localhost/index.html");
  await page.waitForFunction(loaded);
  await page.locator(".van-tabbar-item").getByText("菜价").click();
  const search = page.getByLabel("搜索菜价");
  await search.fill("西兰花");
  const price = page.locator(".market-tile");
  await price.getByText("西蓝花").waitFor();
  const reference = await price.innerText();
  assert.match(reference, /苏州/);
  await price.click();
  await page.locator(".market-page .section-heading-title").filter({ hasText: "西蓝花" }).waitFor();
  await page.getByText("拍价签", { exact: true }).click();
  const panel = page.locator(".scan-panel");
  await panel.getByLabel("查找价签食材").fill("西兰花");
  await panel.locator(".scan-ing-chip").click();
  await panel.getByPlaceholder("例如 2.4").fill("3.55");
  await panel.getByPlaceholder("例如 350").fill("400");
  await panel.getByText("保存价格").click();
  await price.getByText("¥4.44").waitFor();
  assert.match(await price.innerText(), /自录/);
  await page.getByText("清除自录价").click();
  assert.equal(await price.innerText(), reference);
  await search.fill("西红柿");
  await page.locator(".market-tile").getByText("西红柿").click();
  await page.locator(".market-page .recipe-swipe-card").filter({ hasText: "番茄炒蛋" }).first().click();
  await page.locator(".nutrition-fold summary").click();
  const nutrition = page.locator(".nutrition-fold");
  assert.match(await nutrition.innerText(), /蛋白质\/人/);
  assert.match(await nutrition.innerText(), /千卡\/人/);
  await page.close();
}

module.exports = verifyFoodData;
