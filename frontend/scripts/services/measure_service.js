/* 克数实物量具模拟与人数份量联动换算服务 */

/* 优先展示本步提到的食材，用量按整道菜合计 */
var STEP_FOOD_NAMES = {
  tomato: /番茄|西红柿/, egg: /鸡蛋|蛋液|蛋黄|蛋白/, scallion: /葱/,
  cooking_oil: /食用油|热油|底油|倒油|油热|锅.*油/, salt: /盐/, sugar: /白糖|加糖/,
  ginger: /姜/, garlic: /蒜/, broccoli: /西兰花|西蓝花/, shrimp: /虾/,
  sea_bass: /鱼/, green_pepper: /青椒/, pork_loin: /肉丝|里脊/,
  soy_sauce: /豉油|酱油|生抽/, cooking_wine: /料酒/, starch: /淀粉/
};

/*
 * 按目标用餐人数把基准克重按比例缩放
 * 参数 baseGrams 为基准份量克数，baseServings 为基准人数，targetServings 为目标人数
 * 保留到百分之一克，分次加入的小份调料也能与总量对上
 */
function scaleIngredientGrams(baseGrams, baseServings, targetServings) {
  var numericGrams = Number(baseGrams);
  if (baseGrams === null || baseGrams === undefined || !Number.isFinite(numericGrams) || numericGrams <= 0) {
    return 0;
  }
  var safeBaseServings = baseServings;
  if (!Number.isFinite(safeBaseServings) || safeBaseServings <= 0) {
    safeBaseServings = BASE_SERVINGS_DEFAULT;
  }
  if (!Number.isFinite(targetServings) || targetServings <= 0) {
    return 0;
  }
  var ratio = targetServings / safeBaseServings;
  var scaledRaw = numericGrams * ratio;
  var scaledRounded = Math.round(scaledRaw * 100) / 100;
  if (!Number.isFinite(scaledRounded)) {
    return 0;
  }
  return scaledRounded;
}

/*
 * 把量具数量格式化为贴近日常口语的易读文本（如 0.5 / 1 / 1.5）
 * 参数 rawUnits 为换算后的浮点量具数量
 * 返回格式化后的字符串
 */
function formatUtensilCount(rawUnits) {
  var rounded = Math.round(rawUnits * 10) / 10;
  if (rounded < 0.1) {
    return "少许";
  }
  return String(rounded);
}

/*
 * 把食材克重换算成常用量具的份数，缺少克重时显示原文用量
 * 参数 ingredient 为食材对象，targetServings 为当前人数，recipeBaseServings 为可选的菜谱基准人数
 * 返回包含缩放后克重、量具类型、换算文案和填满比例的对象
 */
function buildMeasuredIngredient(ingredient, targetServings, recipeBaseServings) {
  var rule = INGREDIENT_MEASURE_RULES[ingredient.id];
  var hasReference = Boolean(rule && rule.gramsPerUnit > 0);

  var rawGrams = Number(ingredient.grams);
  var hasExactGrams = Number.isFinite(rawGrams) && rawGrams > 0;
  if (!hasExactGrams) {
    var fallbackText = String(ingredient.amountText || "").trim();
    if (fallbackText.length === 0) {
      fallbackText = "用量待补";
    }
    return {
      id: ingredient.id,
      name: ingredient.name,
      hasExactGrams: false,
      unitCount: null,
      grams: null,
      isMain: Boolean(ingredient.isMain),
      utensilType: "",
      unitName: "",
      countText: "",
      summaryText: fallbackText,
      referenceNote: "用量沿用原菜谱的写法",
      fillRatio: 0.45
    };
  }

  var baseServings = recipeBaseServings;
  if (!baseServings || baseServings <= 0) {
    baseServings = BASE_SERVINGS_DEFAULT;
  }
  var scaledGrams = scaleIngredientGrams(rawGrams, baseServings, targetServings);
  if (!hasReference) {
    return {
      id: ingredient.id, name: ingredient.name, isMain: Boolean(ingredient.isMain),
      hasExactGrams: true, grams: scaledGrams, unitCount: null, utensilType: "scale",
      summaryText: "用厨房秤称量", referenceNote: "把容器放上厨房秤，归零后再放食材", fillRatio: 0
    };
  }
  var rawUnitCount = scaledGrams / rule.gramsPerUnit;
  var countText = formatUtensilCount(rawUnitCount);

  var summaryText = "";
  if (countText === "少许") {
    summaryText = "不足 0.1 " + rule.unitName;
  } else {
    summaryText = "约 " + countText + " " + rule.unitName;
  }

  /* 计算图形填充比例，限制在 0.25 到 1.0 之间以便可视化识别 */
  var fillRatio = rawUnitCount;
  if (fillRatio > 1) {
    fillRatio = 1;
  }
  if (fillRatio < 0.25) {
    fillRatio = 0.25;
  }

  return {
    id: ingredient.id,
    name: ingredient.name,
    hasExactGrams: true,
    unitCount: rawUnitCount,
    grams: scaledGrams,
    isMain: Boolean(ingredient.isMain),
    utensilType: rule.utensilType,
    unitName: rule.unitName,
    countText: countText,
    summaryText: summaryText,
    referenceNote: rule.referenceNote + "。1 " + rule.unitName + " 约 " + rule.gramsPerUnit + " 克",
    fillRatio: fillRatio
  };
}

/*
 * 批量换算整道菜谱在目标人数下的实物量具清单
 * 参数 recipe 为菜谱对象，targetServings 为目标人数
 * 返回换算后的食材数组
 */
function getMeasuredRecipeIngredients(recipe, targetServings) {
  var measuredList = [];
  var ingredients = recipe.ingredients;
  var recipeBase = recipe.baseServings;
  if (!recipeBase || recipeBase <= 0) {
    recipeBase = BASE_SERVINGS_DEFAULT;
  }
  var index = 0;
  for (index = 0; index < ingredients.length; index = index + 1) {
    var item = ingredients[index];
    var measuredItem = buildMeasuredIngredient(item, targetServings, recipeBase);
    measuredItem.nameMarkdown = item.nameMarkdown;
    if (recipe.sourceType && !recipe.baseServings && measuredItem.hasExactGrams) {
      measuredItem.referenceNote = "原方按 " + recipeBase + " 人份估算。" + measuredItem.referenceNote;
    }
    measuredList.push(measuredItem);
  }
  return measuredList;
}

/* 只匹配名称或明确的别名，避免把一整锅的油盐都算成单步用量 */
function ingredientsForStep(step, ingredients) {
  var result = [];
  if (!step) {
    return result;
  }
  var text = step.title + " " + step.action;
  for (var index = 0; index < ingredients.length; index = index + 1) {
    var item = ingredients[index];
    var names = STEP_FOOD_NAMES[item.id];
    if (text.includes(item.name) || (names && names.test(text))) {
      result.push(item);
    }
  }
  return result;
}
