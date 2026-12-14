const assert = require("node:assert/strict");

/* 用真实菜谱检查各模块对同一种食材的理解 */
function verifyFoods(app, recipes) {
  for (const dish of recipes) {
    for (const item of dish.ingredients) {
      if (/番茄|西红柿|圣女果/.test(item.name)) {
        assert.ok(app.hasAvoidedIngredient(dish, ["tomato"]), dish.name);
      }
      if (/金枪鱼/.test(item.name)) {
        assert.ok(app.hasAvoidedIngredient(dish, ["sea_bass"]), dish.name);
      }
    }
  }
  assert.ok(!app.creationAvoided("牛肉末", ["pork_loin"]));
  assert.ok(!app.creationAvoided("羊肉末", ["pork_loin"]));
  assert.ok(app.creationAvoided("猪肉末", ["pork_loin"]));
  assert.ok(app.creationAvoided("小番茄", ["tomato"]));
  assert.equal(app.kitchenIngredientId("剩米饭"), app.kitchenIngredientId("米饭"));
  assert.notEqual(app.kitchenIngredientId("米饭"), app.kitchenIngredientId("大米"));
  assert.notEqual(app.kitchenIngredientId("干面条"), app.kitchenIngredientId("鲜面条"));
  const old = [
    { id: "wood_ear", name: "干木耳", grams: 15 },
    { id: "name_泡发木耳", name: "泡发木耳", grams: 180 }
  ];
  const dish = { ingredients: [{ id: "wood_ear", name: "水发木耳", grams: 200 }], baseServings: 2 };
  const shopping = app.buildShoppingList([{ recipe: dish, servings: 2 }], app.indexStock(old));
  assert.equal(shopping[0].missing, 20);
  assert.equal(app.usedStock(old, dish, 2).stock[0].grams, 15);
  assert.equal(old[1].grams, 180);
}

/* 搜索时否定词作用于整组，块数不影响预算，时间不吃掉菜名 */
function verifyRequests(app, recipes) {
  const request = app.parseMealRequest("不要鸡蛋和番茄", recipes);
  assert.equal(request.foods.length, 0);
  assert.ok(request.excluded.includes("鸡蛋") && request.excluded.includes("番茄"));
  const mild = app.parseMealRequest("鸡蛋，别放辣椒", recipes);
  assert.ok(mild.foods.includes("鸡蛋") && mild.excluded.includes("辣椒"));
  const tofu = app.parseMealRequest("2块豆腐", recipes);
  assert.equal(tofu.budget, 0);
  assert.ok(app.parseMealRequest("两块豆腐").foods.includes("豆腐"));
  assert.equal(app.parseMealRequest("两块钱").budget, 2);
  assert.equal(app.parseMealRequest("二十分钟内").minutes, 20);
  assert.ok(tofu.foods.includes("豆腐"));
  const pork = app.parseMealRequest("20分钟做回锅肉", recipes);
  assert.equal(pork.keyword, "回锅肉");
  assert.equal(pork.minutes, 20);
  assert.equal(app.parseMealRequest("糖醋排骨 20分钟", recipes).keyword, "糖醋排骨");
  assert.equal(app.parseMealRequest("想吃回锅肉", recipes).keyword, "回锅肉");
  assert.ok(app.parseMealRequest("不放蒜").excluded.includes("蒜"));
  assert.equal(app.parseMealRequest("不辣，20元").keyword, "");
}

/* 检查封面区分度、价格缺项和一人份换算 */
function verifyReleaseFixes(app) {
  const recipes = [];
  const covers = new Set();
  for (const entry of app.buildRecipeSearchCatalog().items) {
    const dish = entry.recipe;
    recipes.push(dish);
    const cover = app.dishArtwork(dish);
    covers.add(cover);
    assert.equal(app.dishArtwork(dish), cover);
    if (dish.name === "芝士焗土豆") {
      const cost = app.estimateRecipeCost(dish, app.MARKET_PRICES_LIST, 2);
      assert.equal(cost.hasPriceEstimate, false);
      assert.ok(cost.missing.includes("马苏里拉芝士") && cost.missing.includes("黄油"));
      assert.ok(cost.subtotal > 0);
    }
  }
  assert.ok(covers.size >= 400);
  assert.equal(app.dishArtwork(app.RECIPES_DATA[0]), app.RECIPES_DATA[0].image);
  verifyFoods(app, recipes);
  verifyRequests(app, recipes);
  console.log("可区分封面", covers.size, "食材、忌口、估价和搜索回归通过");
}

module.exports = verifyReleaseFixes;
