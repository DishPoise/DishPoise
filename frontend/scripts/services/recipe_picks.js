/* 菜谱标签和搜索框共用菜系名称与调味汁名称 */
var RECIPE_CUISINES = ["川菜", "粤菜", "鲁菜", "苏菜", "浙菜", "闽菜", "湘菜", "徽菜", "日式", "韩式", "意式", "北方家常", "东北菜", "新疆菜", "陕西菜", "湖北菜", "云南菜", "西北菜", "家常"];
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
