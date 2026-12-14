/* 按食材克重和《中国食物成分表》第六版的成分数据估算营养 */

// 成分表按每 100 克记录，供能系数的单位是千卡每克
var NUTRIENT_BASE_GRAMS = 100;
var MACRO_KCAL_PER_GRAM = {
  protein: 4,
  carbs: 4,
  fat: 9
};

// 没有营养资料时保留图表的默认比例，页面根据可信标志隐藏这些数值
var EMPTY_NUTRITION = {
  hasReliableData: false,
  totalKcal: 0,
  perServingKcal: 0,
  proteinGrams: 0,
  carbsGrams: 0,
  fatGrams: 0,
  proteinPercent: 33,
  carbsPercent: 34,
  fatPercent: 33
};

/*
 * 按食材编号或名称查找成分表行数据
 * 参数 item 为菜谱食材对象
 * 返回成分表行对象或 null
 */
function lookupNutritionRow(item) {
  if (!item) {
    return null;
  }
  if (item.id && NUTRITION_PER_100G[item.id]) {
    return NUTRITION_PER_100G[item.id];
  }
  if (typeof resolveIngredientIdByName === "function" && item.name) {
    var resolvedId = resolveIngredientIdByName(item.name, 0);
    if (NUTRITION_PER_100G[resolvedId]) {
      return NUTRITION_PER_100G[resolvedId];
    }
  }
  return null;
}

/* 先把一种食材的成分折算到当前克重，再计入整道菜 */
function addNutrients(totals, row, grams) {
  var factor = grams / NUTRIENT_BASE_GRAMS;
  totals.kcal = totals.kcal + row.kcal * factor;
  totals.protein = totals.protein + row.protein * factor;
  totals.carbs = totals.carbs + row.carbs * factor;
  totals.fat = totals.fat + row.fat * factor;
}

/* 比例按供能而非克重计算，最后一项用差值消除四舍五入的尾差 */
function fillEnergyShares(result, totals) {
  var protein = totals.protein * MACRO_KCAL_PER_GRAM.protein;
  var carbs = totals.carbs * MACRO_KCAL_PER_GRAM.carbs;
  var fat = totals.fat * MACRO_KCAL_PER_GRAM.fat;
  var energy = protein + carbs + fat;
  if (energy > 0) {
    result.proteinPercent = Math.round(protein / energy * 100);
    result.carbsPercent = Math.round(carbs / energy * 100);
    result.fatPercent = Math.max(0, 100 - result.proteinPercent - result.carbsPercent);
  }
}

/* 按实际用餐人数汇总营养，主料缺重量或成分时不展示估算结果 */
function calculateRecipeNutrition(recipe, targetServings) {
  var result = Object.assign({}, EMPTY_NUTRITION);
  if (!recipe || !Array.isArray(recipe.ingredients) || recipe.hasNutritionData === false) {
    return result;
  }

  var totals = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  var missingMain = false;
  for (var item of recipe.ingredients) {
    var grams = scaleIngredientGrams(item.grams, recipe.baseServings, targetServings);
    var row = lookupNutritionRow(item);
    if (!row || grams <= 0) {
      if (item.isMain) {
        missingMain = true;
      }
      continue;
    }
    addNutrients(totals, row, grams);
  }

  result.totalKcal = Math.round(totals.kcal);
  result.hasReliableData = !missingMain && result.totalKcal > 0;
  if (Number.isFinite(targetServings) && targetServings > 0) {
    result.perServingKcal = Math.round(totals.kcal / targetServings);
  }
  result.proteinGrams = Math.round(totals.protein * 10) / 10;
  result.carbsGrams = Math.round(totals.carbs * 10) / 10;
  result.fatGrams = Math.round(totals.fat * 10) / 10;
  fillEnergyShares(result, totals);
  return result;
}
