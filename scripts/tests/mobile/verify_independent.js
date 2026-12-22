/* 从空厨房出发，验证手写采购、临时排时和主动转入菜单 */
const assert = require("node:assert/strict");

/* 只读隔离页面上的状态，检查没有偷偷创建正式菜单或库存 */
function inspectKitchen() {
  const page = document.querySelector("#app")._vnode.component.proxy;
  return {
    stock: page.stock.length,
    plan: page.plan.length,
    notes: page.handwritten.length,
    tasks: page.quickMeals.length,
    shopping: page.shoppingRows.length,
    timers: page.timers.length
  };
}

/* 手写清单既能只记名称，也可以补克数后确认入库 */
async function verifyPersonalShopping(page, panel, loaded) {
  await page.locator(".kitchen-tools").getByText("买菜清单").click();
  const name = panel.getByLabel("采购食材");
  const add = panel.getByText("记下", { exact: true });
  await name.fill("番茄");
  await add.click();
  const check = panel.getByLabel("已买番茄");
  await check.check();
  assert.equal(await panel.getByText(/放进冰箱/).count(), 0);
  assert.equal((await page.evaluate(inspectKitchen)).stock, 0);
  await panel.getByText("补克数").click();
  await panel.getByLabel("采购克数，可不填").fill("300");
  await panel.getByText("保存", { exact: true }).click();
  assert.equal(await check.isChecked(), false);
  await panel.getByText("用清单找菜 ›").click();
  await page.getByText("按手写清单找菜").waitFor();
  await page.locator(".recipe-row-title").filter({ hasText: "番茄炒蛋" }).first().waitFor();
  await page.reload();
  await page.waitForFunction(loaded);
  await page.locator(".kitchen-tools").getByText("买菜清单").click();
  assert.equal((await page.evaluate(inspectKitchen)).plan, 0);
  await check.check();
  await panel.getByText(/放进冰箱/).click();
  await page.getByText("确认入库", { exact: true }).click();
  await panel.getByText("没有待补的食材").waitFor();
  const saved = await page.evaluate(inspectKitchen);
  assert.equal(saved.notes, 0);
  assert.equal(saved.stock, 1);
  assert.equal(saved.plan, 0);
  await panel.locator(".van-popup__close-icon").click();
}

/* 没有菜单时也能按耗时倒推，还可以把临时选的菜转入菜单 */
async function verifyTemporarySchedule(page, panel, loaded) {
  await page.locator(".kitchen-tools").getByText("烹饪计划").click();
  await panel.locator(".week-dates button").nth(1).click();
  await panel.getByText("定点提醒", { exact: true }).click();
  await panel.getByLabel("开饭时间", { exact: true }).fill("18:30");
  await panel.getByText("填耗时", { exact: true }).click();
  await panel.getByLabel("任务名称").fill("煮饭");
  await panel.getByLabel("预计分钟").fill("35");
  await panel.locator("form.tool-entry").getByText("添加", { exact: true }).click();
  await panel.getByText("17:55").waitFor();
  await panel.getByText("提醒", { exact: true }).click();
  await panel.getByText("＋ 选菜").click();
  await panel.getByLabel("菜单选菜搜索").fill("西芹炒虾仁");
  await panel.locator(".menu-option").first().click();
  const before = await page.evaluate(inspectKitchen);
  assert.equal(before.plan, 0);
  assert.equal(before.tasks, 2);
  assert.equal(before.timers, 1);
  await page.reload();
  await page.waitForFunction(loaded);
  await page.locator(".kitchen-tools").getByText("烹饪计划").click();
  await panel.locator(".week-dates button").nth(1).click();
  await panel.getByText("定点提醒", { exact: true }).click();
  await panel.getByText("取消提醒").waitFor();
  await panel.locator(".task-group").filter({ hasText: "煮饭" }).getByText("移除").click();
  assert.equal((await page.evaluate(inspectKitchen)).timers, 0);
  await panel.getByText("加入菜单", { exact: true }).click();
  const after = await page.evaluate(inspectKitchen);
  assert.equal(after.plan, 1);
  assert.equal(after.tasks, 0);
  assert.ok(after.shopping > 0);
  assert.equal(await panel.locator(".schedule-task").count(), 1);
}

/* 两项都应能独立启动，按时间表、清单的顺序再检查一次刷新恢复 */
async function verifyIndependent(browser, serveLocal, loaded) {
  const page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 720 } });
  page.setDefaultTimeout(7500);
  await page.route("**/*", serveLocal);
  await page.goto("http://localhost/index.html");
  await page.waitForFunction(loaded);
  const panel = page.locator(".kitchen-panel").first();
  await verifyPersonalShopping(page, panel, loaded);
  await verifyTemporarySchedule(page, panel, loaded);
  await page.close();
}

module.exports = verifyIndependent;
