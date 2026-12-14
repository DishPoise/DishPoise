/* 食物成分表按每 100 克可食部记录，能量用千卡，蛋白质、碳水和脂肪用克 */
var NUTRIENT_BASE_GRAMS = 100;
var MACRO_KCAL_PER_GRAM = { protein: 4, carbs: 4, fat: 9 };
var NUTRITION_ALIASES = {
  米饭: "cooked_rice", 白米饭: "cooked_rice", 糙米饭: "cooked_brown_rice",
  水发木耳: "wood_ear", 泡发木耳: "wood_ear", 千张结: "tofu_sheets", 百叶: "tofu_sheets", 鲜面条: "fresh_noodles", 干面条: "noodles",
  红薯粉条: "sweet_potato_noodle", 红薯粉丝: "sweet_potato_noodle",
  鸭块: "duck", 老鸭块: "duck", 鸡腿块: "chicken_leg", 土鸡块: "chicken",
  去核红枣: "dried_jujube", 芒果肉: "mango", 牛油果肉: "avocado", 孜然粉: "cumin",
  鳊鱼: "bream", 熟猪血: "pork_blood", 干海米: "dried_shrimp", 红椒: "chili",
  核桃仁: "walnut", 花生碎: "peanut", 冰糖: "sugar", 吐司面包: "bread",
  凉水: "water", 冰块: "water", 开水: "water", 温水: "water", 凉开水: "water"
};
// 这些名称容易被旧菜谱识别成干货或生料，缺相同状态的数据就不参与计算
var UNMATCHED_FORMS = new Set(["泡发银耳", "水发银耳", "水发腐竹", "泡发腐竹", "水发笋干", "泡发黄豆", "熟面条"]);
var NUTRITION_NAMES = new Map();
for (var foodKey of Object.keys(NUTRITION_PER_100G)) {
  NUTRITION_NAMES.set(NUTRITION_PER_100G[foodKey].name, foodKey);
}

/* 精确名称优先于旧编号，避免把一碗熟米饭算成相同重量的大米 */
function lookupNutritionRow(item) {
  if (!item) {
    return null;
  }
  var name = String(item.name || "").trim();
  if (UNMATCHED_FORMS.has(name)) {
    return null;
  }
  var form = foodForm(name);
  if (form) {
    return NUTRITION_PER_100G[form] || null;
  }
  var key = NUTRITION_NAMES.get(name);
  if (Object.prototype.hasOwnProperty.call(NUTRITION_ALIASES, name)) {
    key = NUTRITION_ALIASES[name];
  }
  if (!key && Object.prototype.hasOwnProperty.call(NUTRITION_PER_100G, item.id)) {
    key = item.id;
  }
  if (!key && Object.prototype.hasOwnProperty.call(INGREDIENT_NAME_TO_ID, name)) {
    key = INGREDIENT_NAME_TO_ID[name];
  }
  if (!Object.prototype.hasOwnProperty.call(NUTRITION_PER_100G, key)) {
    return null;
  }
  return NUTRITION_PER_100G[key];
}

/* 先按实际投料量累加整道菜，分餐前不舍入小数 */
function addNutrients(totals, row, grams) {
  var factor = grams / NUTRIENT_BASE_GRAMS;
  totals.kcal = totals.kcal + row.kcal * factor;
  totals.protein = totals.protein + row.protein * factor;
  totals.carbs = totals.carbs + row.carbs * factor;
  totals.fat = totals.fat + row.fat * factor;
}

/* 三段分别取累计刻度的差，避免独立四舍五入后合计变成 101% */
function fillEnergyShares(result, totals) {
  var protein = totals.protein * MACRO_KCAL_PER_GRAM.protein;
  var carbs = totals.carbs * MACRO_KCAL_PER_GRAM.carbs;
  var fat = totals.fat * MACRO_KCAL_PER_GRAM.fat;
  var energy = protein + carbs + fat;
  if (energy > 0) {
    var secondMark = Math.round((protein + carbs) / energy * 100);
    result.proteinPercent = Math.round(protein / energy * 100);
    result.carbsPercent = secondMark - result.proteinPercent;
    result.fatPercent = 100 - secondMark;
  }
}

/* 克数统一保留一位小数 */
function roundNutrient(value) {
  return Math.round(value * 10) / 10;
}

/* 每次按当前成分表重算，避免沿用导入菜谱时已经过期的缺项标记 */
function calculateRecipeNutrition(recipe, targetServings) {
  var result = {
    hasReliableData: false, partial: false, missing: [],
    totalKcal: 0, perServingKcal: 0, proteinGrams: 0, carbsGrams: 0, fatGrams: 0,
    perServingProtein: 0, perServingCarbs: 0, perServingFat: 0,
    proteinPercent: 0, carbsPercent: 0, fatPercent: 0
  };
  if (!recipe || !Array.isArray(recipe.ingredients) || !Number.isSafeInteger(targetServings) || targetServings <= 0) {
    return result;
  }
  var totals = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  var missingMain = false;
  for (var item of recipe.ingredients) {
    if (!item) {
      return result;
    }
    var grams = scaleIngredientGrams(item.grams, recipe.baseServings, targetServings);
    var row = lookupNutritionRow(item);
    if (!row || grams <= 0) {
      if (item.isMain !== false) {
        missingMain = true;
      }
      result.missing.push(item.name || "未命名食材");
      continue;
    }
    addNutrients(totals, row, grams);
  }
  if (missingMain || !Number.isSafeInteger(Math.round(totals.kcal)) || totals.kcal <= 0) {
    return result;
  }
  // 只缺辅料时单独列出已知部分，不使用小计给低热量菜加分
  result.partial = result.missing.length > 0;
  result.hasReliableData = !result.partial;
  result.totalKcal = Math.round(totals.kcal);
  result.perServingKcal = Math.round(totals.kcal / targetServings);
  result.proteinGrams = roundNutrient(totals.protein);
  result.carbsGrams = roundNutrient(totals.carbs);
  result.fatGrams = roundNutrient(totals.fat);
  result.perServingProtein = roundNutrient(totals.protein / targetServings);
  result.perServingCarbs = roundNutrient(totals.carbs / targetServings);
  result.perServingFat = roundNutrient(totals.fat / targetServings);
  fillEnergyShares(result, totals);
  return result;
}
