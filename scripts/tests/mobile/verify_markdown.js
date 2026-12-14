/* 在新的浏览器上下文中核对输入、预览、保存和重新打开 */
const assert = require("node:assert/strict");

// 使用与实际用户相同的表单填写私房菜，检查数据与显示分离
async function verifyMarkdown(browser, serveLocal, loaded) {
  const page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 360, height: 800 } });
  page.setDefaultTimeout(9000);
  await page.route("**/*", serveLocal);
  await page.goto("http://localhost/index.html");
  await page.waitForFunction(loaded);
  // 初始菜可以编辑，列表、左滑和编辑弹窗中都没有删除入口
  const original = page.locator(".recipe-swipe-card").filter({ has: page.locator('[title="编辑菜谱"]') }).first();
  await original.waitFor();
  assert.equal(await original.locator('[title="删除菜谱"]').count(), 0);
  assert.equal(await original.getByText("删除", { exact: true }).count(), 0);
  await original.locator('[title="编辑菜谱"]').click();
  await page.locator(".editor-actions").waitFor();
  assert.equal(await page.locator(".editor-actions").getByText("删除菜谱").count(), 0);
  await page.reload();
  await page.waitForFunction(loaded);
  await page.getByText("新建菜谱", { exact: true }).click();
  const title = page.getByPlaceholder("例如：家常红烧茄子");
  const ingredient = page.getByPlaceholder("输入或选择材料").first();
  const step = page.getByPlaceholder("步骤 1 标题");
  const action = page.getByPlaceholder("写清什么时候放调料、用什么火、做到什么程度");
  const text = "## 备料\n- **黄瓜**洗净\n- 切丁，装盘";
  await title.fill("**小院黄瓜**");
  await page.getByPlaceholder("用空格分隔，如 咸鲜 下饭 快手").fill("**清淡** 家常");
  await ingredient.fill("**黄瓜**");
  await page.locator(".editor-sub-row input[type=number]").first().fill("250");
  await step.fill("**切丁**");
  await page.getByLabel("本步火候").fill("*常温*");
  await action.fill(text);
  await page.locator(".md-preview h2").getByText("备料").waitFor();
  assert.equal(await page.locator(".md-preview li").count(), 2);
  await page.getByText("保存菜谱", { exact: true }).click();
  await page.locator(".dish-headline h1 strong").getByText("小院黄瓜").waitFor();
  await page.getByText("专注跟做", { exact: true }).click();
  const focus = page.locator(".focus-screen");
  await focus.locator(".focus-copy li strong").getByText("黄瓜").waitFor();
  assert.equal(await focus.locator(".focus-copy li").count(), 2);
  await focus.locator(".film-parts").getByText(/切丁/).waitFor();
  await focus.getByText("‹ 返回菜谱").click();
  await page.getByText("写点自己的做法").click();
  const note = page.getByLabel("我的下厨笔记");
  await note.fill("**下次**少放盐\n> 先尝再加");
  await page.locator(".note-editor .md-preview blockquote").waitFor();
  await page.getByText("记下了").click();
  await page.locator(".pencil-note strong").getByText("下次").waitFor();
  await page.reload();
  await page.waitForFunction(loaded);
  const saved = await page.evaluate(readPrivateRecipe);
  assert.equal(saved.name, "小院黄瓜");
  assert.equal(saved.ingredients[0].name, "黄瓜");
  assert.equal(saved.ingredients[0].id, "cucumber");
  assert.equal(saved.steps[0].heat, "常温");
  assert.equal(saved.steps[0].actionMarkdown, text);
  await page.evaluate(openPrivateDish);
  await page.locator(".editor-actions").getByText("删除菜谱").click();
  await page.locator(".van-dialog").getByText("确认删除").click();
  await page.locator(".editor-actions").waitFor({ state: "hidden" });
  assert.notEqual((await page.evaluate(readPrivateRecipe)).id, saved.id);
  await page.close();
}

// 由正式编辑入口打开临时创建的菜谱，检查私房菜仍能确认后删除
function openPrivateDish() {
  const app = document.querySelector("#app")._vnode.component.proxy;
  app.handleOpenEditRecipe(app.recipes[0]);
}

// 临时浏览器只创建了一道私房菜
function readPrivateRecipe() {
  return loadUserRecipesList()[0];
}

module.exports = verifyMarkdown;
