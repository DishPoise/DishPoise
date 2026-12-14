/* 菜价、价签和采购预算共用同一种重量单位 */
var GRAMS_PER_JIN = 500;
// 每两人份只对少量日常调料摊销，乳制品、坚果、大量用酒等都要有单独报价
var SEASONING_YUAN = 0.35;
var SEASONING_GRAMS = 30;
var SMALL_SEASONING = /^(食用油|花生油|香油|辣椒油|小葱|葱花|生抽|老抽|酱油|料酒|黄酒|香醋|陈醋|白醋|米醋|冰糖|剁椒|干辣椒|小米椒|花椒|八角|桂皮|黑胡椒粉|白胡椒粉|辣椒粉|五香粉|豆瓣酱|黄豆酱|番茄酱|豆豉|蚝油|鱼露|玉米淀粉|红薯淀粉|香菜|干酵母|泡打粉|小苏打|肉桂粉)$/;
// 同一批报价供整本菜谱重复查询，换城市或重录价签时会生成新数组
var priceIndexes = new WeakMap();

/* 保留原版支持的食材，未出现在周报中的食材仅使用手动录入的价格 */
var EXTRA_PRICE_ITEMS = [
  { id: "shrimp", name: "虾仁", category: "meat" },
  { id: "sea_bass", name: "鲈鱼", category: "meat" },
  { id: "pork_loin", name: "猪里脊", category: "meat" },
  { id: "chicken_breast", name: "鸡胸肉", category: "meat" },
  { id: "mozzarella", name: "马苏里拉芝士", category: "egg" },
  { id: "milk", name: "牛奶", category: "egg" },
  { id: "butter", name: "黄油", category: "egg" },
  { id: "pork_fat_lean", name: "猪肉末", category: "meat" },
  { id: "scallion", name: "小葱", category: "veg" },
  { id: "shiitake", name: "鲜香菇", category: "veg" },
  { id: "soft_tofu", name: "嫩豆腐", category: "grain" },
  { id: "cooking_oil", name: "食用油", category: "seasoning" }
];

var SCAN_TAG_SAMPLES = [
  {
    id: "sample_potato",
    ingredientId: "potato",
    title: "盒装土豆",
    rawLabel: "¥2.4 / 350g",
    priceYuan: 2.4,
    weightGrams: 350
  },
  {
    id: "sample_tomato",
    ingredientId: "tomato",
    title: "散装番茄",
    rawLabel: "¥2.5 / 500g",
    priceYuan: 2.5,
    weightGrams: 500
  },
  {
    id: "sample_pork",
    ingredientId: "pork_lean",
    title: "冷鲜瘦肉",
    rawLabel: "¥9.9 / 300g",
    priceYuan: 9.9,
    weightGrams: 300
  }
];

/*
 * 把超市价签的标价与克重折算为每斤（500g）单价
 * 参数 priceYuan 为售价（元），weightGrams 为克数
 * 返回保留 2 位小数的元/斤单价
 */
function convertTagToPricePerJin(priceYuan, weightGrams) {
  if (!Number.isFinite(weightGrams) || !Number.isFinite(priceYuan) || weightGrams <= 0 || priceYuan < 0) {
    return 0;
  }
  var perJin = (priceYuan / weightGrams) * GRAMS_PER_JIN;
  if (!Number.isFinite(perJin * 100)) {
    return 0;
  }
  return Math.round(perJin * 100) / 100;
}

/* 根据价签更新对应的报价和涨跌幅，找不到食材时返回空值 */
function updateMarketPrice(prices, ingredientId, newPrice) {
  var item = findMarketPriceItem(ingredientId, prices);
  if (!item || !Number.isFinite(newPrice) || newPrice <= 0) {
    return null;
  }
  var oldPrice = item.pricePerJin;
  item.pricePerJin = newPrice;
  if (oldPrice > 0) {
    var changeRate = (newPrice - oldPrice) / oldPrice;
    item.changePercent = Math.round(changeRate * 100);
  }
  item.tag = "个人报价";
  return item;
}

/* 把个人报价覆盖在公开周报之上，保留其他食材的真实来源 */
function mergePersonalPrices(rows, overrides) {
  var list = clonePlainData(rows);
  var ids = Object.keys(overrides);
  for (var index = 0; index < ids.length; index = index + 1) {
    var id = ids[index];
    var saved = overrides[id];
    if (!saved || !Number.isFinite(saved.price) || saved.price <= 0) {
      continue;
    }
    var row = updateMarketPrice(list, id, saved.price);
    if (!row) {
      var extra = findMarketPriceItem(id, EXTRA_PRICE_ITEMS);
      if (extra) {
        row = clonePlainData(extra);
        row.pricePerJin = saved.price;
        list.push(row);
      }
    }
    if (row) {
      row.tag = "自录 " + saved.day;
      // 自录价与参考价的差额不能当成周涨幅
      row.changePercent = null;
    }
  }
  return list;
}

/*
 * 根据当日菜价表查找单个食材每斤价格
 * 参数 ingredientId 为食材编号，marketList 为当日菜价数组
 * 返回对应价格对象，未收录调料返回 null
 */
function findMarketPriceItem(ingredientId, marketList) {
  var index = priceIndexes.get(marketList);
  if (!index || index.size !== marketList.length) {
    index = new Map();
    for (var row of marketList) {
      index.set(row.id, row);
    }
    priceIndexes.set(marketList, index);
  }
  return index.get(ingredientId) || null;
}

/*
 * 估算整道菜按当日菜价采购的成本与平均涨跌幅
 * 参数 recipe 为菜谱对象，marketList 为当日菜价数组，targetServings 为人数
 * 返回估算总价（元）、是否可估算标识和主料平均涨跌幅
 */
function estimateRecipeCost(recipe, marketList, targetServings) {
  var unavailable = { estimatedYuan: null, hasPriceEstimate: false, averageDeltaPercent: 0 };
  if (!recipe || !Array.isArray(recipe.ingredients) || !Array.isArray(marketList)) {
    return unavailable;
  }
  var baseServings = recipe.baseServings;
  if (!Number.isFinite(baseServings) || baseServings <= 0) {
    baseServings = BASE_SERVINGS_DEFAULT;
  }
  var totalCost = 0;
  var deltaSum = 0;
  var pricedMainCount = 0;
  var pricedWeightedCount = 0;
  var mainKnown = false;
  var missing = [];
  var allowance = 0;
  var index = 0;

  for (index = 0; index < recipe.ingredients.length; index = index + 1) {
    var item = recipe.ingredients[index];
    if (!item) {
      return unavailable;
    }
    if (item.id === "water" || /^(清水|凉水|开水|温水|热水|冰块)$/.test(item.name)) {
      continue;
    }
    var grams = scaleIngredientGrams(item.grams, baseServings, targetServings);
    if (grams <= 0) {
      missing.push(item.name || "未知用料");
      continue;
    }
    var priceRow = findMarketPriceItem(marketFoodId(item), marketList);

    if (priceRow && Number.isFinite(priceRow.pricePerJin) && priceRow.pricePerJin > 0 && grams > 0) {
      pricedWeightedCount = pricedWeightedCount + 1;
      var jinWeight = grams / GRAMS_PER_JIN;
      totalCost = totalCost + jinWeight * priceRow.pricePerJin;
      if (item.isMain) {
        mainKnown = true;
        if (Number.isFinite(priceRow.changePercent)) {
          deltaSum = deltaSum + priceRow.changePercent;
          pricedMainCount = pricedMainCount + 1;
        }
      }
    } else if (item.isMain === false && SMALL_SEASONING.test(item.name) &&
        grams <= SEASONING_GRAMS * targetServings / BASE_SERVINGS_DEFAULT) {
      allowance = allowance + SEASONING_YUAN * targetServings / BASE_SERVINGS_DEFAULT;
    } else {
      missing.push(item.name || "未知用料");
    }
  }

  if (missing.length || !pricedWeightedCount || !Number.isFinite(totalCost)) {
    unavailable.missing = missing;
    if (mainKnown && totalCost >= 0.01 && Number.isSafeInteger(Math.round(totalCost * 100))) {
      unavailable.subtotal = Math.round(totalCost * 100) / 100;
    }
    return unavailable;
  }
  totalCost = totalCost + allowance;
  var averageDelta = 0;
  if (pricedMainCount > 0) {
    averageDelta = Math.round(deltaSum / pricedMainCount);
  }

  var roundedCost = Math.round(totalCost * 100) / 100;
  if (!Number.isFinite(roundedCost) || roundedCost <= 0) {
    return unavailable;
  }
  return {
    estimatedYuan: roundedCost,
    seasoningAllowance: allowance,
    hasPriceEstimate: true,
    averageDeltaPercent: averageDelta
  };
}
