const assert = require("node:assert/strict");

/* 遍历应用实际加载的菜谱，分开统计整道菜和只算出部分用料的结果 */
function checkCoverage(app) {
  const entries = app.buildRecipeSearchCatalog().items;
  const prices = app.MARKET_PRICES_LIST;
  assert.ok(Object.keys(app.NUTRITION_PER_100G).length >= 305);
  let priced = 0;
  let subtotals = 0;
  let complete = 0;
  let partial = 0;
  for (const entry of entries) {
    const recipe = entry.recipe;
    const cost = app.estimateRecipeCost(recipe, prices, 2);
    if (cost.subtotal) {
      subtotals = subtotals + 1;
      assert.equal(cost.hasPriceEstimate, false);
    }
    if (cost.hasPriceEstimate) {
      assert.ok(cost.estimatedYuan > 0 && Number.isFinite(cost.estimatedYuan), recipe.name);
      priced = priced + 1;
    }
    const nutrition = app.calculateRecipeNutrition(recipe, 2);
    if (nutrition.hasReliableData) {
      complete = complete + 1;
      assert.equal(nutrition.missing.length, 0);
      assert.equal(nutrition.proteinPercent + nutrition.carbsPercent + nutrition.fatPercent, 100);
    }
    if (nutrition.partial) {
      assert.ok(!nutrition.hasReliableData && nutrition.missing.length > 0);
      partial = partial + 1;
    }
  }
  assert.ok(priced >= 83 && priced + subtotals >= 100 && complete >= 200, "请检查是否丢失了报价或营养记录");
  console.log("菜谱", entries.length, "可估价", priced, "仅已知价格", subtotals, "完整营养", complete, "仅小计", partial);
}

/* 验证同城优先、缺项补价、用户覆盖及清单金额的一致性 */
function checkMarket(app) {
  const reports = app.MARKET_REPORTS;
  const ids = new Set();
  for (const report of Object.values(reports)) {
    assert.ok(app.validMarketReport(report, report));
    for (const row of report.items) {
      ids.add(row.id);
    }
  }
  assert.ok(ids.size >= 90);
  assert.equal(app.MARKET_PRICES_LIST.length, ids.size);
  const local = app.preferredMarket({ regionCity: "苏州市" });
  const prices = app.referenceRows(reports, local);
  assert.equal(app.findMarketPriceItem("tomato", prices).city, "苏州");
  assert.equal(app.findMarketPriceItem("pork_belly", prices).city, "烟台");
  assert.equal(app.preferredMarket({ regionProvince: "山东省", regionCity: "济南市" }), "yantai");
  const invalid = app.clonePlainData(reports.sjz);
  invalid.items[0].pricePerJin = -1;
  assert.ok(!app.validMarketReport(invalid, reports.sjz));
  const older = app.clonePlainData(reports.sjz);
  older.date = "2024-01-01";
  assert.ok(!app.validMarketReport(older, reports.sjz));
  const saved = { broccoli: { price: 6, day: "2026-12-14" } };
  const personal = app.mergePersonalPrices(prices, saved);
  assert.equal(app.findMarketPriceItem("broccoli", personal).changePercent, null);
  const food = { id: "broccoli", name: "西兰花", grams: 250, isMain: true, missing: 250 };
  const dish = { ingredients: [food], baseServings: 2 };
  assert.equal(app.estimateRecipeCost(dish, personal, 2).estimatedYuan, 3);
  assert.equal(app.priceShoppingRows([food], personal)[0].cost, 3);
  assert.equal(app.parsePriceTag("小番茄 8元/斤", prices).ingredientId, "cherry_tomato");
}

/* 生料和熟料应匹配不同的行，缺项不能变成零热量 */
function checkNutrition(app) {
  const food = { id: "rice", name: "熟米饭", grams: 200, isMain: true };
  const dish = { baseServings: 2, ingredients: [food], hasNutritionData: false };
  const single = app.calculateRecipeNutrition(dish, 1);
  const family = app.calculateRecipeNutrition(dish, 6);
  assert.equal(single.perServingKcal, 130);
  assert.equal(single.perServingProtein, 2.4);
  assert.equal(family.perServingProtein, single.perServingProtein);
  assert.equal(family.totalKcal, 780);
  assert.equal(app.estimateRecipeCost(dish, app.MARKET_PRICES_LIST, 2).hasPriceEstimate, false);
  assert.equal(app.calculateRecipeNutrition(dish, 0).hasReliableData, false);
  assert.equal(app.lookupNutritionRow({ id: "tofu_skin", name: "千张" }).foodCode, "031509");
  assert.equal(app.lookupNutritionRow({ id: "kelp", name: "水发海带" }).foodCode, "052004");
  assert.equal(app.lookupNutritionRow({ id: "wood_ear", name: "干木耳" }).kcal, 265);
  assert.equal(app.lookupNutritionRow({ name: "水发木耳" }).kcal, 27);
  assert.equal(app.lookupNutritionRow({ id: "yuba", name: "水发腐竹" }), null);
  food.name = "大米";
  assert.equal(app.calculateRecipeNutrition(dish, 2).perServingKcal, 346);
  dish.ingredients.push({ id: "unknown", name: "自调酱", grams: 20, isMain: false });
  assert.equal(app.calculateRecipeNutrition(dish, 2).partial, true);
  food.grams = null;
  const missing = app.calculateRecipeNutrition(dish, 2);
  assert.ok(!missing.partial && !missing.hasReliableData);
}

/* 用同一份公开数据验证标签、估算和选菜逻辑 */
function verifyFoodData(app) {
  checkMarket(app);
  checkNutrition(app);
  checkCoverage(app);
}

module.exports = verifyFoodData;
