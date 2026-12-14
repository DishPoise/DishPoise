/* 在独立页面里检查心得与删除确认，不读取用户的真实厨房 */
const assert = require("node:assert/strict");

/* 只取本次测试的记录和口味偏好 */
function savedJournal() {
  return { records: loadCookHistoryRecords(), taste: loadUserTasteProfile() };
}

/* 模拟手机空间不足，验证删除失败时页面仍然保留原记录 */
function blockHistoryWrite() {
  window.normalHistorySave = window.saveCookHistoryRecords;
  window.saveCookHistoryRecords = rejectSave;

  /* 本轮不允许写入 */
  function rejectSave() {
    return false;
  }
}

/* 恢复测试页面的写入能力 */
function restoreHistoryWrite() {
  window.saveCookHistoryRecords = window.normalHistorySave;
}

/* 比较对话框的出现、取消、确认以及刷新后的结果 */
async function answerHistoryDialog(page, title, action) {
  const dialog = page.locator(".van-dialog:visible");
  await dialog.getByText(title, { exact: true }).waitFor();
  await dialog.getByText(action, { exact: true }).click();
  await dialog.waitFor({ state: "hidden" });
}

/* 在隔离页面模拟最后一步已完成，不启动真实的灶台提醒 */
function finishTestDish() {
  const app = document.querySelector("#app")._vnode.component.proxy;
  app.currentStepIndex = app.activeRecipe.steps.length - 1;
  app.activeStep.timerSeconds = 0;
  app.handlePrimaryStepAction();
}

/* 在隔离页面复制一份配方作为私房菜，避免改变安装时的招牌菜 */
function openCustomMeal() {
  const app = document.querySelector("#app")._vnode.component.proxy;
  const custom = clonePlainData(app.recipes[0]);
  custom.id = "custom_journal";
  custom.name = "我的清蒸鱼";
  custom.isCustom = true;
  app.recipes = app.recipes.concat([custom]);
  app.handleOpenRecipe(custom.id);
}

/* 关闭推荐后记录同一道菜两次，分别保存、修改、取消和删除 */
async function verifyJournal(browser, serveLocal, loaded) {
  const page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 360, height: 800 } });
  page.setDefaultTimeout(9000);
  await page.route("**/*", serveLocal);
  await page.goto("http://localhost/index.html");
  await page.waitForFunction(loaded);
  const tabs = page.locator(".van-tabbar-item");
  const profile = tabs.last();
  const toggle = page.getByRole("switch", { name: "个性化推荐" });
  const form = page.locator(".feedback-form");
  const rows = page.locator(".history-entry");
  const note = form.getByLabel("这次下厨的心得");
  const submit = form.getByText("再记一顿");
  await page.locator(".start-dish").click();
  await page.getByText("专注跟做", { exact: true }).click();
  await page.locator(".focus-body").waitFor();
  await page.evaluate(finishTestDish);
  await page.locator(".focus-screen").waitFor({ state: "hidden" });
  await rows.first().getByLabel("编辑下厨心得").waitFor();
  const box = await rows.first().boundingBox();
  assert.ok(box.y >= 0 && box.y + box.height <= page.viewportSize().height, "完成做菜后应看到记录入口");
  const gear = page.getByLabel("个人信息设置", { exact: true });
  const close = page.getByLabel("关闭个人弹窗");
  await close.click();
  await gear.click();
  assert.equal(await toggle.getAttribute("aria-checked"), "true");
  await toggle.click();
  await page.locator(".taste-panel").waitFor({ state: "hidden" });
  const before = await page.evaluate(savedJournal);
  assert.equal(before.taste.personalized, false);
  assert.equal(before.records.length, 1);
  assert.equal(before.records[0].stars, null);
  await close.click();
  await page.getByLabel("查看下厨记录").click();
  assert.equal(await rows.first().locator(".rating-clear").getAttribute("aria-pressed"), "true");
  await rows.first().getByLabel("编辑下厨心得").fill("第一次，葱最后放");
  await rows.first().getByText("保存修改").click();
  await rows.first().getByText("第一次，葱最后放").waitFor();
  assert.equal(await rows.count(), 1);
  await page.reload();
  await page.waitForFunction(loaded);
  await page.locator(".personal-filters").getByText("做过").click();
  await page.locator(".recipe-row-title").first().click();
  await profile.click();
  await page.getByLabel("查看下厨记录").click();
  assert.equal(await note.inputValue(), "");
  await submit.click();
  assert.equal(await rows.count(), 2);
  const initial = await page.evaluate(savedJournal);
  assert.deepEqual(initial.taste, before.taste);
  assert.equal(initial.records[0].stars, null);
  assert.equal(initial.records[1].stars, null);
  await rows.first().getByText(/未评价/).waitFor();
  await rows.first().getByText("编辑评价与心得").click();
  const editing = rows.first();
  await editing.locator(".van-rate__item").nth(3).click();
  await editing.getByText("有点咸", { exact: true }).click();
  await page.getByLabel("编辑下厨心得").fill("第二次，**少放**一勺生抽");
  await editing.locator(".md-preview strong").getByText("少放").waitFor();
  const save = editing.getByText("保存修改");
  await save.click();
  const rated = await page.evaluate(savedJournal);
  assert.equal(rated.records.length, 2);
  assert.equal(rated.records[0].stars, 4);
  assert.equal(rated.records[0].feedbackLabel, "有点咸");
  assert.equal(rated.records[0].cookedAt, initial.records[0].cookedAt);
  assert.equal(rated.records[0].recordId, initial.records[0].recordId);
  assert.equal(rated.records[1].stars, null);
  assert.deepEqual(rated.taste, before.taste);
  await rows.first().getByText("编辑评价与心得").click();
  await page.getByLabel("编辑下厨心得").fill("取消这次修改");
  await rows.first().getByText("取消").click();
  await page.reload();
  await page.waitForFunction(loaded);
  await page.locator(".catalog-heading").waitFor();
  assert.equal(await page.locator(".pick-ribbon").count(), 0);
  assert.equal(await page.locator(".daily-dish .pencil-score").count(), 0);
  await profile.click();
  await gear.click();
  assert.equal(await toggle.getAttribute("aria-checked"), "false");
  await close.click();
  await page.getByLabel("查看下厨记录").click();
  await editing.locator(".md-copy strong").getByText("少放").waitFor();
  await editing.getByText(/4 星.*有点咸/).waitFor();
  await editing.getByText("编辑评价与心得").click();
  await editing.getByText("不评价").click();
  await save.click();
  const unrated = await page.evaluate(savedJournal);
  assert.equal(unrated.records[0].stars, null);
  assert.equal(unrated.records[0].feedbackLabel, "");
  await editing.getByText(/未评价/).waitFor();
  await rows.last().getByText("第一次，葱最后放").waitFor();
  await rows.first().getByText("删除").click();
  await answerHistoryDialog(page, "删除这次下厨记录？", "取消");
  assert.equal(await rows.count(), 2);
  await rows.last().getByText("删除").click();
  await answerHistoryDialog(page, "删除这次下厨记录？", "确认删除");
  assert.equal(await rows.count(), 1);
  assert.equal((await page.evaluate(savedJournal)).records[0].reflection, "第二次，**少放**一勺生抽");
  const clear = page.getByText("清空记录", { exact: true });
  await clear.click();
  await answerHistoryDialog(page, "清空下厨记录？", "取消");
  assert.equal(await rows.count(), 1);
  await page.evaluate(blockHistoryWrite);
  await clear.click();
  await answerHistoryDialog(page, "清空下厨记录？", "确认清空");
  assert.equal(await rows.count(), 1);
  await page.evaluate(restoreHistoryWrite);
  await clear.click();
  await answerHistoryDialog(page, "清空下厨记录？", "确认清空");
  assert.equal(await rows.count(), 0);
  await close.click();
  await gear.click();
  await toggle.click();
  await page.reload();
  await page.waitForFunction(loaded);
  await page.locator(".pick-ribbon").first().waitFor();
  assert.equal((await page.evaluate(savedJournal)).records.length, 0);
  await page.evaluate(openCustomMeal);
  await page.getByText("专注跟做", { exact: true }).click();
  await page.locator(".focus-body").waitFor();
  await page.evaluate(finishTestDish);
  await page.getByLabel("编辑下厨心得").waitFor();
  const custom = await page.evaluate(savedJournal);
  assert.equal(custom.records.length, 1);
  assert.equal(custom.records[0].recipeId, "custom_journal");
  assert.equal(custom.records[0].stars, null);
  await page.getByLabel("编辑下厨心得").fill("蒸好再撒葱花");
  await rows.first().getByText("保存修改").click();
  const amended = await page.evaluate(savedJournal);
  assert.equal(amended.records.length, 1);
  assert.equal(amended.records[0].reflection, "蒸好再撒葱花");
  await page.close();
}

module.exports = verifyJournal;
