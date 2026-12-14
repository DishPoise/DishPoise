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

/* 分开核对同主料与同做法，旧版的喜好不能当作真实下厨记录 */
function verifyInterests(app) {
  var original = app.clonePlainData(app.RECIPES_DATA[0]);
  original.id = "custom_test";
  original.isCustom = true;
  original.name = "清蒸番茄";
  original.ingredients = [{ name: "番茄", id: "tomato", isMain: true, grams: 220 }];
  var sameFood = app.clonePlainData(original);
  sameFood.name = "炒番茄";
  sameFood.id = "other_food";
  var sameMethod = app.clonePlainData(original);
  sameMethod.name = "清蒸鱼";
  sameMethod.id = "other_method";
  sameMethod.ingredients = [{ name: "鲈鱼", id: "sea_bass", isMain: true, grams: 220 }];
  var dishes = [original, sameFood, sameMethod];
  var taste = app.emptyKitchen().taste;
  var profileView = app.createTasteView();
  var page = { userTasteProfile: taste };
  taste.likedDishIds = [original.id];
  taste.enjoyedCookingIds = [original.id];
  assert.equal(app.collectInterests(taste, dishes, []), null);

  // 用实际的完菜入口保存一次未打星的私房菜，避免只验证手工构造的信号
  page.cookHistory = [];
  page.personalized = true;
  page.activeRecipe = original;
  page.draftReflection = "记住本次心得";
  page.draftReview = app.mealReview();
  app.vant = { showToast: ignoreToast };
  app.window.crypto = require("node:crypto").webcrypto;
  profileView.methods.handleSubmitCookingFeedback.call(page);
  var history = page.cookHistory;
  assert.equal(history[0].stars, null);
  assert.equal(history[0].recipeId, original.id);
  var options = { history: history };
  var ranked = app.rankRecipesForUser(dishes, page.userTasteProfile, [], "", options);
  for (var entry of ranked) {
    assert.ok(entry.interestPoints > 0);
  }
  var learned = app.collectInterests(page.userTasteProfile, dishes, history);
  var repeated = app.collectInterests(page.userTasteProfile, dishes, history.concat(history));
  assert.equal(app.interestBonus(sameFood, learned), app.interestBonus(sameFood, repeated));
  history[0].stars = 2;
  assert.equal(app.collectInterests(page.userTasteProfile, dishes, history), null);
  history[0].stars = null;

  history[0].stars = 5;
  var high = app.collectInterests(taste, dishes, history);
  assert.ok(app.interestBonus(sameFood, high) > app.interestBonus(sameFood, learned));
  assert.ok(app.interestBonus(sameMethod, high) > app.interestBonus(sameMethod, learned));
  profileView.methods.changeLearning.call(page, false);
  assert.equal(app.collectInterests(page.userTasteProfile, dishes, history), null);
  assert.equal(app.loadUserTasteProfile().learnFromMeals, false);
  assert.equal(history[0].reflection, "记住本次心得");
  profileView.methods.handleSubmitCookingFeedback.call(page);
  assert.equal(page.cookHistory[0].skipLearning, true);
  profileView.methods.changeLearning.call(page, true);
  assert.equal(page.userTasteProfile.likedDishIds[0], original.id);
  page.userTasteProfile.personalized = false;
  assert.equal(app.collectInterests(page.userTasteProfile, dishes, history), null);
}

/* 逻辑测试不显示浏览器提示 */
function ignoreToast() {
  return;
}

/* 两台手机各选一道菜，旧备份没有标记时也能合并 */
function verifyInterestMerge(app) {
  var base = app.emptyKitchen();
  delete base.taste.likedDishIds;
  delete base.taste.enjoyedCookingIds;
  delete base.taste.learnFromMeals;
  var local = app.clonePlainData(base);
  var remote = app.clonePlainData(base);
  local.taste.likedDishIds = ["tomato_egg"];
  remote.taste.likedDishIds = ["steamed_bass"];
  remote.taste.learnFromMeals = false;
  var merged = app.mergeKitchen(base, local, remote, {});
  assert.equal(merged.taste.likedDishIds.length, 2);
  assert.equal(merged.taste.learnFromMeals, false);
  assert.ok(app.validKitchen(merged));
  merged.taste.likedDishIds = "tomato_egg";
  assert.equal(app.validKitchen(merged), false);
}

/* 重名只影响展示，编辑、云同步和做过次数仍按原始配方编号区分 */
function verifyDishVersions(app) {
  var library = app.createLibraryView().computed;
  var first = { id: "custom_1", isCustom: true, name: "回锅肉", nameMarkdown: "**回锅肉**" };
  var second = { id: "custom_2", isCustom: true, name: "回锅肉" };
  var third = { id: "custom_3", isCustom: true, name: "回锅肉【青椒版】" };
  var page = { recipes: [second, first, third], loadedLibraries: 2 };
  var menu = library.modernRecipes.call(page);
  var titles = new Set();
  for (var recipe of menu) {
    titles.add(recipe.name);
  }
  assert.equal(titles.size, menu.length);
  assert.equal(menu[1].nameMarkdown, "**回锅肉**【私房版】");
  assert.equal(menu[0].name, "回锅肉【私房2版】");
  assert.equal(menu[2].name, "回锅肉【青椒私房版】");
  assert.equal(first.name, "回锅肉");
  assert.equal(first.nameMarkdown, "**回锅肉**");
  var history = app.createHistoryView().computed;
  var records = [{ recipeId: first.id }, { recipeId: first.id }];
  var counts = history.cookedCounts.call({ cookHistory: records });
  assert.equal(counts.get(first.id), 2);
  var entries = [{ recipe: first }, { recipe: second }];
  var cooked = app.filterHomeRecipeEntries(entries, "", "all", [], "全部", "cooked", counts);
  assert.equal(cooked.length, 1);
  assert.equal(cooked[0].recipe.id, first.id);
  var cleared = history.cookedCounts.call({ cookHistory: [] });
  assert.equal(cleared.size, 0);
}

/* 复用已加载的前端环境，避免重复解析整份菜谱 */
function verifyPreferences(app) {
  verifyRanking(app);
  verifyInterests(app);
  verifyDishVersions(app);
  verifyInterestMerge(app);
  var base = verifyExtension(app);
  verifyConflict(app, base);
}

module.exports = verifyPreferences;
