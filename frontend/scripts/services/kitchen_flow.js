/* 显示采购价时按一斤 500 克换算，库存保留两位小数 */
var GRAMS_PER_JIN = 500;
var STOCK_PRECISION = 100;

/* 这些标记只描述当天菜单，不挪用收藏和下厨记录的编号 */
function mealDoneKey(date, recipeId) {
  return "cooked/" + date + "/" + recipeId;
}

/* 同一周先安排的菜优先使用库存，单独看某天时也要扣除前几天的需求 */
function shoppingForDay(meals, stock, dates, selectedDay) {
  var available = Object.assign(Object.create(null), stock);
  var earlier = Object.create(null);
  var today = [];
  var target = dates.indexOf(selectedDay);
  for (var meal of meals) {
    if (meal.done || !meal.recipe) {
      continue;
    }
    var day = dates.indexOf(meal.date);
    if (day === target) {
      today.push(meal);
    } else if (day >= 0 && day < target) {
      addRecipeNeeds(earlier, meal.recipe, meal.servings);
    }
  }
  for (var key of Object.keys(earlier)) {
    available[key] = Math.max(0, (available[key] || 0) - earlier[key].grams);
  }
  var rows = buildShoppingList(today, available);
  // 同一种菜如果前几天也缺，先补上那部分，避免刚入库又被前面的菜单占用
  for (var row of rows) {
    var previous = earlier[row.id];
    if (row.missing > 0 && previous && previous.grams > (stock[row.id] || 0)) {
      var carry = previous.grams - (stock[row.id] || 0);
      row.carry = Math.round(carry * STOCK_PRECISION) / STOCK_PRECISION;
      var total = Math.round((row.grams + row.carry) * STOCK_PRECISION);
      row.missing = Math.ceil(total / STOCK_PRECISION);
      row.checkKey = purchaseKey(row);
    }
  }
  return rows;
}

/* 价格缺失时留空，已标价的食材才参加采购金额合计 */
function priceShoppingRows(rows, prices) {
  var priced = [];
  for (var source of rows) {
    var row = Object.assign({}, source);
    var price = findMarketPriceItem(row.id, prices);
    row.cost = null;
    if (row.missing > 0 && price && Number.isFinite(price.pricePerJin) && price.pricePerJin > 0) {
      var yuan = row.missing * price.pricePerJin / GRAMS_PER_JIN;
      row.cost = Math.round(yuan * 100) / 100;
    }
    priced.push(row);
  }
  return priced;
}

/* 对照当前清单重新计算，勾选过但已不再缺少的项目不会重复入库 */
function summarizeShopping(rows, checks, scope) {
  var total = 0;
  var priced = 0;
  var purchases = [];
  var remaining = 0;
  for (var row of rows) {
    if (purchaseChecked(row, checks, scope)) {
      if (row.missing > 0) {
        purchases.push(row);
      }
      continue;
    }
    remaining = remaining + 1;
    if (row.cost !== null) {
      total = total + row.cost;
      priced = priced + 1;
    }
  }
  return { purchases: purchases, amount: total.toFixed(2), priced: priced, remaining: remaining };
}

/* 在副本中累加这次买到的克重。任何一项超过限制都不写入，避免只转入一部分 */
function receivePurchases(stock, purchases) {
  var result = clonePlainData(stock);
  for (var row of purchases) {
    if (!Number.isFinite(row.missing) || row.missing <= 0) {
      return null;
    }
    var food = findRecipeInList(result, row.id);
    if (!food) {
      food = { id: row.id, name: row.name, grams: 0 };
      result.push(food);
    }
    food.grams = Math.round((food.grams + row.missing) * STOCK_PRECISION) / STOCK_PRECISION;
    if (food.grams > STOCK_GRAMS_LIMIT) {
      return null;
    }
  }
  return result;
}

/* 只扣冰箱里确实有的食材。缺料、用量不明或没登记过的食材都不会生成负库存 */
function usedStock(stock, dish, servings) {
  var totals = Object.create(null);
  addRecipeNeeds(totals, dish, servings);
  var remaining = [];
  var labels = [];
  for (var item of stock) {
    var food = Object.assign({}, item);
    var need = totals[food.id];
    if (need && need.grams > 0) {
      var used = Math.min(food.grams, need.grams);
      used = Math.round(used * STOCK_PRECISION) / STOCK_PRECISION;
      food.grams = Math.round((food.grams - used) * STOCK_PRECISION) / STOCK_PRECISION;
      labels.push(food.name + " " + used + " 克");
    }
    if (food.grams > 0) {
      remaining.push(food);
    }
  }
  return { stock: remaining, labels: labels };
}

/* 扩展同步开启时一次提交两份数据。本机分开存储时先写勾选，另一项失败就还原 */
function saveKitchenPair(field, value, checks, previousChecks) {
  if (!validExtraField(field, value) || !validExtraField("checks", checks)) {
    return false;
  }
  if (extraSyncActive()) {
    var cache = activeKitchen.cache;
    var next = Object.assign({}, cache);
    next.local = Object.assign({}, cache.local);
    next.local[field] = clonePlainData(value);
    next.local.checks = clonePlainData(checks);
    return commitLocalKitchen(activeKitchen, next);
  }
  if (!writeStoredJson(KITCHEN_KEYS.checks, checks)) {
    return false;
  }
  if (!writeStoredJson(KITCHEN_KEYS[field], value)) {
    writeStoredJson(KITCHEN_KEYS.checks, previousChecks);
    return false;
  }
  return true;
}
