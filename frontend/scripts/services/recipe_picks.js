/* 家用配方的风味方向和主料可以组合选择，古籍继续按原文查找 */
var RECIPE_CUISINES = ["川菜", "粤菜", "鲁菜", "苏菜", "浙菜", "闽菜", "湘菜", "徽菜", "日式", "韩式", "意式", "北方家常", "家常"];
var PICK_FOODS = ["鸡蛋", "豆腐", "虾仁", "鸡胸肉", "鸡腿", "猪肉", "牛肉", "鱼", "番茄", "土豆", "青椒", "胡萝卜", "洋葱", "西蓝花", "包菜", "西葫芦", "米饭", "面条"];
var HOUSE_CUISINES = {
  kung_pao_chicken: "川菜", mapo_tofu: "川菜", fish_fragrant_eggplant: "川菜",
  steamed_bass: "粤菜", spicy_pork: "家常", garlic_broccoli: "家常", tomato_egg: "家常",
  tomato_beef: "家常", cola_wings: "家常", sour_potato: "家常"
};

/* 旧版本地保存的招牌菜也能参加菜系筛选 */
function recipeCuisine(recipe) {
  if (recipe.cuisine) {
    return recipe.cuisine;
  }
  if (recipe.isCustom && recipe.flavorTags) {
    for (var tag of recipe.flavorTags) {
      if (RECIPE_CUISINES.includes(tag) || CREATION_RULES.cuisines.includes(tag)) {
        return tag;
      }
    }
  }
  if (!recipe.isCustom && Object.prototype.hasOwnProperty.call(HOUSE_CUISINES, recipe.id)) {
    return HOUSE_CUISINES[recipe.id];
  }
  return "";
}

/* 调汁方式来自实际步骤，避免把只提到酱料名称的菜当作现成配方 */
function recipeSauce(recipe) {
  if (recipe.guideNote === undefined && !recipe.isCustom && !recipeCuisine(recipe)) {
    return "";
  }
  for (var step of recipe.steps || []) {
    if (step.sauce) {
      return step.sauce;
    }
  }
  return "";
}

/* 同义食材走现有编号，大类用同一套忌口分组 */
function usesSelectedFood(recipe, name) {
  if (name === "鱼") {
    return matchesMarketIngredientFilter(recipe, "sea_bass");
  }
  if (name === "面条") {
    return matchesMarketIngredientFilter(recipe, "noodles") || matchesMarketIngredientFilter(recipe, "fresh_noodles");
  }
  if (name === "猪肉") {
    return matchesMarketIngredientFilter(recipe, "pork_loin");
  }
  var id = kitchenIngredientId(name);
  for (var ingredient of recipe.ingredients) {
    var actual = normalizeSearchWords(ingredient.name || "");
    if (name === "番茄" && actual.includes("酱")) {
      continue;
    }
    if (ingredient.id === id || actual.includes(name)) {
      return true;
    }
  }
  return false;
}

/* 多选食材时每一项都要用到，调味和菜系条件也必须同时满足 */
function matchesRecipePicks(recipe, foods, cuisine, needsSauce) {
  if (cuisine && recipeCuisine(recipe) !== cuisine) {
    return false;
  }
  if (needsSauce && !recipeSauce(recipe)) {
    return false;
  }
  for (var name of foods) {
    if (!usesSelectedFood(recipe, name)) {
      return false;
    }
  }
  return true;
}
