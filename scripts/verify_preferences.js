/* 用相同的菜谱和不同的设置，分别验证排序、同步和数据隔离 */
var assert = require("node:assert/strict");

/* 保持价格和口味不变，分别比较厨艺和饮食目标对第一名的影响 */
function verifyRanking(app) {
  var tomato = app.findRecipeInList(app.RECIPES_DATA, "tomato_egg");
  var easy = app.clonePlainData(tomato);
  var hard = app.clonePlainData(tomato);
  var profile = app.clonePlainData(app.DEFAULT_USER_TASTE_PROFILE);
  var dishes = [hard, easy];
  easy.difficulty = 1;
  hard.difficulty = 3;

  /* 使用空价目表排除价格差异 */
  function first(options) {
    return app.rankRecipesForUser(dishes, profile, [], "", options)[0].recipe;
  }

  assert.equal(first({ skill: "beginner" }), easy);
  assert.equal(first({ skill: "expert" }), hard);
  hard.difficulty = 1;
  for (var item of hard.ingredients) {
    if (item.id === "egg") {
      item.grams = item.grams * 3;
    }
  }
  assert.equal(first({ goal: "fat_loss" }), easy);
  assert.equal(first({ goal: "muscle_gain" }), hard);
  hard.ingredients.push({ id: "sugar", name: "冰糖", grams: 30 });
  assert.equal(first({ goal: "low_sugar" }), easy);
  assert.ok(app.scoreVariety(easy));
  var cost = { hasPriceEstimate: true, estimatedYuan: 15 };
  assert.ok(app.scoreBudget(easy, 2, cost, 30).points > app.scoreBudget(easy, 2, cost, 10).points);
  hard.ingredients.push({ id: "unknown", name: "未知食材", isMain: true });
  assert.equal(app.scoreEnergy(hard, 2), null);
  assert.match(app.scoreProtein(hard, 2).reason, /主料/);
  var steam = app.clonePlainData(hard);
  steam.name = "清蒸鲈鱼";
  assert.ok(app.scoreEnergy(steam, 2).points > 0);
  assert.ok(!app.scoreEnergy(steam, 2).reason.includes("千卡"));
  profile.avoidIngredientIds = ["egg"];
  assert.equal(app.rankRecipesForUser(dishes, profile, [], "", {}).length, 0);
  assert.equal(app.validServingCount(-1), 1);
  assert.equal(app.validServingCount(100), 12);
  assert.equal(app.validDailyBudget(999), 200);
  assert.equal(app.validDailyBudget(Infinity), app.DEFAULT_ACCOUNT_STATE.dailyBudgetYuan);
}

/* 真实打包六类资料，再核对单独修改一条笔记只生成一个增量块 */
function verifyExtension(app) {
  var base = app.emptyKitchen();
  assert.equal(Object.keys(app.packKitchen(base)).length, 4);
  var expanded = Object.assign(app.emptyKitchen(), app.deviceKitchenExtras());
  expanded.stock.push({ id: "egg", name: "鸡蛋", grams: 130 });
  expanded.plan.push({ date: "2028-2-29", recipeId: "tomato_egg", name: "番茄炒蛋", servings: 2 });
  expanded.prices.egg = { day: "2026-12-13", price: 4.8 };
  expanded.checks.egg = true;
  expanded.notes.tomato_egg = "少放油";
  var cloud = { kitchen: base, blocks: app.packKitchen(base), revision: 1 };
  var update = app.planKitchenWrite(cloud, expanded);
  assert.equal(Object.keys(update.put).length, 6);
  assert.ok(app.sameKitchenValue(app.unpackKitchen(update.blocks), expanded));
  var next = app.clonePlainData(expanded);
  next.notes.tomato_egg = "小火";
  var previous = { kitchen: expanded, blocks: update.blocks, revision: 2 };
  assert.deepEqual(Object.keys(app.planKitchenWrite(previous, next).put), ["t6"]);
  assert.ok(!app.validMealDate("2026-2-29"));
  next.stock[0].grams = Infinity;
  assert.ok(!app.validKitchen(next));
  next.stock = [];
  next.settings.allowAnonymousStats = true;
  assert.ok(!app.validKitchen(next));
  var broken = app.clonePlainData(expanded);
  broken.plan.push(null);
  assert.ok(!app.validExtraSections(broken));
  broken = app.clonePlainData(expanded);
  broken.recipes.push({ id: "custom_test", name: "试验菜", isCustom: true, steps: [null], ingredients: [] });
  assert.ok(!app.validKitchen(broken));
  assert.ok(app.sameKitchenValue(app.basicKitchenOnly(expanded), base));
  return expanded;
}

/* 两台设备改不同资料时自动合并，改同一条笔记时等待选择 */
function verifyConflict(app, base) {
  var local = app.clonePlainData(base);
  var remote = app.clonePlainData(base);
  local.stock[0].grams = 250;
  remote.stock.push({ id: "tomato", name: "番茄", grams: 400 });
  local.settings.defaultServings = 4;
  remote.settings.dietaryGoal = "fat_loss";
  var decision = {};
  var merged = app.mergeKitchen(base, local, remote, decision);
  assert.ok(!decision.needsChoice);
  assert.equal(merged.stock.length, 2);
  assert.equal(merged.stock[0].grams, 250);
  assert.equal(merged.settings.defaultServings, 4);
  assert.equal(merged.settings.dietaryGoal, "fat_loss");
  delete local.notes.tomato_egg;
  remote.notes.tomato_egg = "改用小锅";
  app.mergeKitchen(base, local, remote, decision);
  assert.equal(decision.extraConflict, "菜谱笔记");
  var chosen = app.mergeKitchen(base, local, remote, { choice: "remote" });
  assert.equal(chosen.notes.tomato_egg, "改用小锅");
}

/* 复用已加载的前端环境，避免重复解析整份菜谱 */
function verifyPreferences(app) {
  verifyRanking(app);
  var base = verifyExtension(app);
  verifyConflict(app, base);
}

module.exports = verifyPreferences;
