/* 核对 AI 返回的草稿在人数换算和私房菜编辑后仍可使用 */
const assert = require("node:assert/strict");

/* 测试配方保留主料重复出现和调味料分次加入两种常见情况 */
function makeResponse() {
  return {
    formatVersion: 1,
    servings: 2,
    name: "青椒炒蛋",
    minutes: 12,
    steps: [
      { title: "打蛋", heat: "常温", timerSeconds: 0, motion: "打蛋", action: "【鸡蛋 2 枚】放【食盐 1 克】打散，【青椒 150 克】切丝。" },
      { title: "炒蛋", heat: "中火", timerSeconds: 45, motion: "翻炒", action: "【食用油 12 克】烧热，倒入【蛋液 100 克】推炒45秒盛出。" },
      { title: "合炒", heat: "中火", timerSeconds: 120, motion: "翻炒", action: "炒青椒2分钟，加【盐 1 克】，倒回鸡蛋，炒到完全凝固。" }
    ]
  };
}

/* 选项必须能独立计量，避免把名字接近的两种食材合并 */
function verifyCatalog(app) {
  var ids = new Set();
  var names = [];
  for (var section of app.CREATION_FOOD_GROUPS) {
    for (var name of section.foods) {
      var food = app.creationFood(name);
      assert.ok(!ids.has(food.id), name + "和其他食材共用编号");
      ids.add(food.id);
      names.push(name);
    }
  }
  assert.ok(ids.size >= 300);
  for (var quick of app.CREATION_RULES.quickFoods) {
    assert.ok(names.includes(quick));
  }
  for (var alias of Object.keys(app.CREATION_FOOD_ALIASES)) {
    assert.ok(app.selectedCreationName(names, alias), alias);
  }
  assert.equal(app.matchesFoodSearch("土豆", "马铃薯"), true);
  assert.equal(app.matchesFoodSearch("鲈鱼", "龙利鱼"), false);
  assert.equal(app.selectedCreationName(["花椰菜"], "花菜"), "花椰菜");
}

/* 校验未选菜系的口味创作、计时、缺料与忌口处理 */
function verifyGeneratedRecipe(app) {
  verifyCatalog(app);
  var selection = { ingredients: ["青椒", "鸡蛋"], cuisine: "", flavors: ["咸鲜"] };
  var raw = makeResponse();
  var dish = app.buildCreationDraft(raw, selection, []);
  var form = app.createEditorFormFromRecipe(dish);
  var saved = app.normalizeRecipeEditorForm(form);
  assert.ok(saved.valid);
  var recipe = saved.data;
  assert.equal(app.findRecipeInList(recipe.ingredients, "salt").grams, 2);
  assert.equal(app.findRecipeInList(recipe.ingredients, "egg").grams, 100);
  assert.equal(recipe.steps[1].timerSeconds, 45);
  assert.equal(recipe.steps[2].timerSeconds, 120);
  for (var step of recipe.steps) {
    assert.ok(step.clips && step.clips.length > 0);
    for (var name of step.clips) {
      assert.ok(app.MOTION_GUIDES[name]);
    }
  }
  var cooking = app.createCookingView().computed;
  var page = { activeRecipe: recipe, activeStep: recipe.steps[0], currentServings: 4 };
  page.stepAdditions = cooking.stepAdditions.call(page);
  var action = cooking.stepInstructions.call(page);
  assert.match(action, /鸡蛋 200 克/);
  assert.match(action, /食盐 2 克/);
  assert.equal(app.selectedCreationName(["番茄"], "西红柿"), "番茄");

  /* 忌口检测要覆盖步骤正文以及食材表 */
  function conflict() {
    app.buildCreationDraft(raw, selection, ["green_pepper"]);
  }
  assert.throws(conflict, /忌口/);

  /* 未列出克数的原料不能直接视作已经使用 */
  function missing() {
    app.buildCreationDraft(raw, selection, []);
  }
  selection.ingredients.push("玉米");
  assert.throws(missing, /玉米/);
  selection.ingredients.pop();
  raw.steps[0].action = "【鸡蛋 2 克】打散。";
  assert.throws(missing, /鸡蛋用量/);
  raw.steps[0].action = "【鸡蛋 2 枚】【青椒 150 克】【盐 100 克】";
  assert.throws(missing, /盐量/);
  raw = makeResponse();
  raw.steps[0].action = raw.steps[0].action + "【猪肉 120 克】切丝";
  assert.throws(missing, /没有选择的主料/);
  raw = makeResponse();
  raw.steps[1].timerSeconds = Infinity;
  assert.throws(missing, /整数秒/);
  raw = makeResponse();
  raw.formatVersion = 2;
  assert.throws(missing, /版本/);
  raw = makeResponse();
  raw.servings = 4;
  assert.throws(missing, /份数/);
  raw = makeResponse();
  raw.steps[1].timerSeconds = 15;
  assert.throws(missing, /第 2 步.*不一致/);
  for (var invalid of [-1, 15000, 0.1, null, "45", true]) {
    raw.steps[1].timerSeconds = invalid;
    assert.throws(missing, /整数秒/);
  }
  raw = makeResponse();
  delete raw.steps[1].motion;
  assert.throws(missing, /动作/);
  raw.steps[1].motion = "__proto__";
  assert.throws(missing, /动作/);
  raw = makeResponse();
  raw.steps[2].heat = "随便";
  assert.throws(missing, /火候/);
  raw = makeResponse();
  raw.steps[1].action = "【鸡蛋 120 克】倒入锅中。";
  assert.throws(missing, /重复出现/);
  raw = makeResponse();
  raw.steps[2].action = "放盐适量";
  assert.throws(missing, /用量未按要求/);
  raw = makeResponse();
  raw.steps[2].action = "炒青椒2分钟，再放入食盐，倒回鸡蛋，炒到完全凝固。";
  assert.throws(missing, /第 3 步.*食盐缺少本次用量/);
  raw = makeResponse();
  raw.minutes = 1;
  assert.throws(missing, /总时长/);
  raw = makeResponse();
  raw.steps.push(raw.steps[2]);
  assert.throws(missing, /重复/);
}

module.exports = verifyGeneratedRecipe;
