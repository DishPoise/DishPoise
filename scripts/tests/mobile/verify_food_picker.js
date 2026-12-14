/* 在隔离的浏览器里检查面板，所有食材只写入测试页 */
const assert = require("node:assert/strict");

/* 新增库存、同名食材、零库存和忌口食材 */
function fillTestFridge() {
  var app = document.querySelector("#app")._vnode.component.proxy;
  app.stock = [
    { name: "西红柿", grams: 300 },
    { name: "番茄", grams: 100 },
    { name: "豆苗", grams: 0 },
    { name: "虾仁", grams: 150 }
  ];
  app.userTasteProfile.avoidIngredientIds = ["shrimp"];
}

/* 模拟手机返回键，关闭面板时保留原来的选择 */
function pressBack() {
  var app = document.querySelector("#app")._vnode.component.proxy;
  app.handleDeviceBack();
}

/* 只在本次选择的面板内查找，避免点到背景的同名按钮 */
function choice(panel, name) {
  return panel.getByRole("button", { name: name, exact: true });
}

/* 在窄屏上跨分类多选，检验搜索、确认、撤销和数量上限 */
async function verifyFoodPicker(page) {
  await page.setViewportSize({ width: 320, height: 640 });
  var target = page.locator(".creation-form");
  var open = target.getByText("分类选食材");
  var panel = page.locator(".food-picker");
  var search = panel.getByLabel("搜索全部食材");
  var grid = panel.locator(".food-grid");
  var selected = target.locator(".creation-selected button");
  assert.equal(await target.locator(".creation-choices").first().locator("button").count(), 12);
  await open.click();
  await choice(panel, "肉禽").click();
  await choice(grid, "鸡腿").click();
  await choice(panel, "水产").click();
  await choice(grid, "虾仁").click();
  await search.fill("西红柿");
  await choice(grid, "番茄").click();
  await choice(panel, "选好了").click();
  await panel.waitFor({ state: "hidden" });
  assert.equal(await selected.count(), 5);
  await page.getByLabel("输入食材").fill("西红柿");
  await target.getByText("加入", { exact: true }).click();
  assert.equal(await selected.count(), 5);

  await open.click();
  await choice(panel, "清空").click();
  await choice(panel, "取消").click();
  await panel.waitFor({ state: "hidden" });
  assert.equal(await selected.count(), 5);
  await open.click();
  await choice(panel, "清空").click();
  await choice(panel, "蔬菜").click();
  var buttons = grid.locator("button");
  for (var index = 0; index < 11; index = index + 1) {
    await buttons.nth(index).click();
  }
  const notice = page.locator(".van-toast--bottom").filter({ hasText: "最多选 10 种" });
  await notice.waitFor();
  const toast = await notice.boundingBox();
  const screen = page.viewportSize();
  assert.ok(toast.y > screen.height * 0.6 && toast.y + toast.height < screen.height, "底部提示超出显示范围");
  assert.ok(Math.abs(toast.x + toast.width / 2 - screen.width / 2) <= 1, "底部提示应水平居中");
  assert.ok(toast.x >= 0 && toast.x + toast.width <= screen.width, "提示应在屏幕内换行");
  assert.equal(await panel.getByText(/最多选 10 种/).count(), 0);
  assert.equal(await panel.locator(".food-basket button").count(), 10);
  await buttons.first().click();
  await buttons.nth(10).click();
  assert.equal(await panel.locator(".food-basket button").count(), 10);
  await page.evaluate(pressBack);
  await panel.waitFor({ state: "hidden" });
  assert.equal(await selected.count(), 5);

  await page.evaluate(fillTestFridge);
  await open.click();
  await choice(panel, "我的冰箱").waitFor();
  assert.equal(await grid.locator("button").count(), 1);
  await choice(grid, "西红柿").click();
  await search.fill("番茄");
  assert.equal(await grid.locator("button").count(), 1);
  await search.fill("虾");
  await panel.getByText(/没找到合适的食材/).waitFor();
  await choice(panel, "清空搜索").click();
  await choice(panel, "水产").click();
  assert.equal(await choice(grid, "虾仁").count(), 0);
  await choice(panel, "选好了").click();
  await panel.waitFor({ state: "hidden" });
  assert.equal(await selected.count(), 1);
  await page.getByLabel("移除西红柿").waitFor();
  await page.close();
}

module.exports = verifyFoodPicker;
