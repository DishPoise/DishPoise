/* 核对纯文字、排版原稿和应用计算使用的字段 */
const assert = require("node:assert/strict");

// 菜名、材料和步骤需保留原稿，同时能继续匹配用量和动作
function verifyRecipeFormatting(app) {
  const recipe = app.RECIPES_DATA[0];
  const form = app.createEditorFormFromRecipe(recipe);
  const old = recipe.steps[0];
  form.name = "**" + recipe.name + "**";
  form.ingredients[0].name = "**" + recipe.ingredients[0].name + "**";
  form.steps[0].title = "*" + old.title + "*";
  form.steps[0].action = "**" + old.action + "**";
  const checked = app.normalizeRecipeEditorForm(form);
  assert.ok(checked.valid);
  const result = checked.data;
  assert.equal(result.ingredients[0].id, recipe.ingredients[0].id);
  assert.equal(result.steps[0].action, old.action);
  assert.ok(app.sameKitchenValue(result.steps[0].addGrams, old.addGrams));
  const reopened = app.createEditorFormFromRecipe(result);
  assert.equal(reopened.name, form.name);
  assert.equal(reopened.ingredients[0].name, form.ingredients[0].name);
  assert.equal(reopened.steps[0].action, form.steps[0].action);
  const view = app.createCookingView().computed;
  const page = { activeRecipe: result, activeStep: result.steps[0], currentServings: 4 };
  page.stepAdditions = view.stepAdditions.call(page);
  const text = view.stepInstructions.call(page);
  for (const portion of page.stepAdditions) {
    assert.ok(text.includes(portion.name + " " + portion.grams + " 克"));
  }
}

// 原始 HTML 只能显示为文字，离线预览不自动向外部请求文件
function verifyMarkdownLogic(app) {
  const parser = app.getMarkdownParser();
  assert.match(parser.render("**少放盐**"), /<strong>少放盐<\/strong>/);
  assert.match(parser.render("# 备料"), /<h1>备料<\/h1>/);
  assert.match(parser.render("- 食盐\n- 鸡蛋"), /<li>鸡蛋<\/li>/);
  assert.match(parser.render("<b>黄瓜</b>"), /&lt;b&gt;/);
  const image = parser.render("![图片说明](https://example.invalid/food.jpg)");
  assert.doesNotMatch(image, /<img|https:/);
  assert.match(image, /图片说明/);
  assert.equal(app.markdownText("**土豆** *鸡蛋*"), "土豆 鸡蛋");
  assert.equal(app.markdownText("^清蒸"), "^清蒸");
  verifyRecipeFormatting(app);
}

module.exports = verifyMarkdownLogic;
