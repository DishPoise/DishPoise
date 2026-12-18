/* 完成标记按日期和菜谱编号保存，避免同一道菜跨天时互相影响 */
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
      row.carry = roundStockGrams(carry);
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
    var price = findMarketPriceItem(marketFoodId(row), prices);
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

// 每个账号只保留本机最近一百条食材入库明细
var RECEIPT_LIMIT = 100;

/* 逐行校验实购总重和可选的实付款，金额按分保存，避免把留空当成免费 */
function purchaseReceipt(items, drafts, date) {
  var records = [];
  if (items.length !== drafts.length) {
    return null;
  }
  for (var i = 0; i < items.length; i = i + 1) {
    var item = items[i];
    var draft = drafts[i];
    var grams = Number(draft.actualGrams);
    var paidFen = null;
    var pack = String(draft.pack || "").trim();
    if (draft.id !== item.id || !Number.isFinite(grams) || grams <= 0 || grams > STOCK_GRAMS_LIMIT ||
        grams !== roundStockGrams(grams) || pack.length > 40) {
      return null;
    }
    if (draft.paidYuan !== "") {
      if (!/^\d+(?:\.\d{1,2})?$/.test(String(draft.paidYuan))) {
        return null;
      }
      paidFen = Math.round(Number(draft.paidYuan) * 100);
      if (!Number.isSafeInteger(paidFen)) {
        return null;
      }
    }
    records.push({
      id: item.id, name: item.name, date: date, missing: item.missing,
      actualGrams: grams, pack: pack, paidFen: paidFen
    });
  }
  return records;
}

/* 不足量时只扣掉已经买到的部分，手写清单的剩余需求仍可继续勾选 */
function remainingPurchases(shopping, records) {
  var rest = [];
  for (var food of shopping) {
    var row = findRecipeInList(records, food.id);
    if (!row) {
      rest.push(food);
    } else if (food.grams > row.actualGrams) {
      var left = Object.assign({}, food);
      left.grams = roundStockGrams(food.grams - row.actualGrams);
      delete left.checkedGrams;
      rest.push(left);
    }
  }
  return rest;
}

/* 在副本中累加这次买到的克重。任何一项超过限制都不写入，避免只转入一部分 */
function receivePurchases(stock, purchases) {
  var result = stockByForm(stock);
  for (var row of purchases) {
    var grams = row.actualGrams;
    if (grams === undefined) {
      grams = row.missing;
    }
    if (!Number.isFinite(grams) || grams <= 0 || grams !== roundStockGrams(grams)) {
      return null;
    }
    var food = findRecipeInList(result, row.id);
    if (!food) {
      food = { id: row.id, name: row.name, grams: 0 };
      result.push(food);
    }
    food.grams = roundStockGrams(food.grams + grams);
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
  for (var food of stockByForm(stock)) {
    var need = totals[food.id];
    if (need && need.grams > 0) {
      var used = Math.min(food.grams, need.grams);
      used = roundStockGrams(used);
      food.grams = roundStockGrams(food.grams - used);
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
