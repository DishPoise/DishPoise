/* 按食材克重和《中国食物成分表》第六版的成分数据估算营养 */

var MACRO_KCAL_PER_GRAM = {
  protein: 4,
  carbs: 4,
  fat: 9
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

/*
 * 计算整道菜在指定用餐人数下的总营养素与单人营养素
 * 参数 recipe 为菜谱对象，targetServings 为用餐人数
 * 返回热量、蛋白质、碳水、脂肪、三大营养素供能占比与数据可信标识
 */
function calculateRecipeNutrition(recipe, targetServings) {
  if (!recipe || !Array.isArray(recipe.ingredients) || recipe.hasNutritionData === false) {
    return {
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
  }

  var baseServings = recipe.baseServings;
  if (!Number.isFinite(baseServings) || baseServings <= 0) {
    baseServings = BASE_SERVINGS_DEFAULT;
  }

  var totalKcal = 0;
  var totalProtein = 0;
  var totalCarbs = 0;
  var totalFat = 0;
  var matchedCount = 0;
  var missingMain = false;

  var ingredients = recipe.ingredients;
  var index = 0;
  for (index = 0; index < ingredients.length; index = index + 1) {
    var item = ingredients[index];
    if (!Number.isFinite(Number(item.grams)) || Number(item.grams) <= 0) {
      if (item.isMain) {
        missingMain = true;
      }
      continue;
    }
    var scaledGrams = scaleIngredientGrams(
      item.grams,
      baseServings,
      targetServings
    );
    var nutrientRow = lookupNutritionRow(item);
    if (!nutrientRow && item.isMain) {
      missingMain = true;
    }
    if (nutrientRow && scaledGrams > 0) {
      matchedCount = matchedCount + 1;
      var weightFactor = scaledGrams / 100;
      totalKcal = totalKcal + nutrientRow.kcal * weightFactor;
      totalProtein = totalProtein + nutrientRow.protein * weightFactor;
      totalCarbs = totalCarbs + nutrientRow.carbs * weightFactor;
      totalFat = totalFat + nutrientRow.fat * weightFactor;
    }
  }

  /* 按每克供能系数计算蛋白、碳水、脂肪供能百分比，用于界面比例条显示 */
  var proteinEnergy = totalProtein * MACRO_KCAL_PER_GRAM.protein;
  var carbsEnergy = totalCarbs * MACRO_KCAL_PER_GRAM.carbs;
  var fatEnergy = totalFat * MACRO_KCAL_PER_GRAM.fat;
  var energySum = proteinEnergy + carbsEnergy + fatEnergy;

  var proteinPercent = 33;
  var carbsPercent = 34;
  var fatPercent = 33;
  if (energySum > 0) {
    proteinPercent = Math.round((proteinEnergy / energySum) * 100);
    carbsPercent = Math.round((carbsEnergy / energySum) * 100);
    fatPercent = 100 - proteinPercent - carbsPercent;
    if (fatPercent < 0) {
      fatPercent = 0;
    }
  }

  var safeServings = targetServings;
  if (!Number.isFinite(safeServings) || safeServings <= 0) {
    safeServings = 1;
  }

  var isReliable = !missingMain && matchedCount > 0 && Math.round(totalKcal) > 0;
  return {
    hasReliableData: isReliable,
    totalKcal: Math.round(totalKcal),
    perServingKcal: Math.round(totalKcal / safeServings),
    proteinGrams: Math.round(totalProtein * 10) / 10,
    carbsGrams: Math.round(totalCarbs * 10) / 10,
    fatGrams: Math.round(totalFat * 10) / 10,
    proteinPercent: proteinPercent,
    carbsPercent: carbsPercent,
    fatPercent: fatPercent
  };
}
