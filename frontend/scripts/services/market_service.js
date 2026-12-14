/* 菜价、价签和采购预算共用同一种重量单位 */
var GRAMS_PER_JIN = 500;
// 只有配料没有标价时才套用这笔费用，单位为元。主料缺价格就不估总价
var SEASONING_YUAN = 0.35;
// 同一批报价供整本菜谱重复查询，换城市或重录价签时会生成新数组
var priceIndexes = new WeakMap();

/* 保留原版支持的食材，未出现在周报中的食材仅使用手动录入的价格 */
var EXTRA_PRICE_ITEMS = [
  { id: "shrimp", name: "虾仁", category: "meat" },
  { id: "sea_bass", name: "鲈鱼", category: "meat" },
  { id: "pork_loin", name: "猪里脊", category: "meat" },
  { id: "chicken_breast", name: "鸡胸肉", category: "meat" }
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
  var missingMain = false;
  var index = 0;

  for (index = 0; index < recipe.ingredients.length; index = index + 1) {
    var item = recipe.ingredients[index];
    if (!item) {
      return unavailable;
    }
    if (!Number.isFinite(Number(item.grams)) || Number(item.grams) <= 0) {
      if (item.isMain !== false) {
        missingMain = true;
      }
      continue;
    }
    var grams = scaleIngredientGrams(
      item.grams,
      baseServings,
      targetServings
    );
    if (item.id === "water") {
      continue;
    }
    var priceRow = findMarketPriceItem(marketFoodId(item), marketList);

    if (priceRow && Number.isFinite(priceRow.pricePerJin) && priceRow.pricePerJin > 0 && grams > 0) {
      pricedWeightedCount = pricedWeightedCount + 1;
      var jinWeight = grams / GRAMS_PER_JIN;
      totalCost = totalCost + jinWeight * priceRow.pricePerJin;
      if (item.isMain) {
        if (Number.isFinite(priceRow.changePercent)) {
          deltaSum = deltaSum + priceRow.changePercent;
          pricedMainCount = pricedMainCount + 1;
        }
      }
    } else if (item.isMain !== false) {
      missingMain = true;
    } else if (grams > 0) {
      /* 仅当食材本身有明确克重时才加入基础调味小额摊销 */
      totalCost = totalCost + SEASONING_YUAN * targetServings / BASE_SERVINGS_DEFAULT;
    }
  }

  if (pricedWeightedCount === 0 || missingMain || !Number.isFinite(totalCost)) {
    return unavailable;
  }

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
    hasPriceEstimate: true,
    averageDeltaPercent: averageDelta
  };
}
