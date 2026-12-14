/* 食材目录、菜谱查找和列表筛选 */
var FAST_RECIPE_MINUTES = 15;

var BASE_INGREDIENT_CATALOG_OPTIONS = [
  { id: "tomato", name: "番茄" },
  { id: "egg", name: "鲜鸡蛋" },
  { id: "broccoli", name: "西蓝花" },
  { id: "shrimp", name: "青虾仁" },
  { id: "sea_bass", name: "鲜鲈鱼" },
  { id: "pork_loin", name: "猪里脊" },
  { id: "green_pepper", name: "青椒" },
  { id: "garlic", name: "紫皮蒜" },
  { id: "scallion", name: "小葱" },
  { id: "ginger", name: "生姜" },
  { id: "salt", name: "食盐" },
  { id: "sugar", name: "白糖" },
  { id: "soy_sauce", name: "生抽" },
  { id: "cooking_oil", name: "食用油" },
  { id: "starch", name: "玉米淀粉" },
  { id: "cooking_wine", name: "料酒" }
];

/* 构建供编辑弹层与目录使用的全量标准食材选项表 */
function buildIngredientCatalogOptions() {
  var list = BASE_INGREDIENT_CATALOG_OPTIONS.slice(0);
  var seenIds = {};
  var index = 0;
  for (index = 0; index < list.length; index = index + 1) {
    seenIds[list[index].id] = true;
  }
  if (typeof STANDARD_INGREDIENT_CATALOG !== "undefined" && Array.isArray(STANDARD_INGREDIENT_CATALOG)) {
    for (index = 0; index < STANDARD_INGREDIENT_CATALOG.length; index = index + 1) {
      var item = STANDARD_INGREDIENT_CATALOG[index];
      if (!seenIds[item.id]) {
        seenIds[item.id] = true;
        list.push({ id: item.id, name: item.name });
      }
    }
  }
  return list;
}

var INGREDIENT_CATALOG_OPTIONS = buildIngredientCatalogOptions();

/*
 * 根据食材编号查找食材标准中文名
 * 参数 ingredientId 为食材编号
 * 返回中文名称
 */
function findIngredientDisplayName(ingredientId) {
  var index = 0;
  for (index = 0; index < INGREDIENT_CATALOG_OPTIONS.length; index = index + 1) {
    if (INGREDIENT_CATALOG_OPTIONS[index].id === ingredientId) {
      return INGREDIENT_CATALOG_OPTIONS[index].name;
    }
  }
  return "食材";
}

/*
 * 根据用户填写的材料名称反查标准食材编号，支持别名表与常见关键词匹配
 * 参数 rawName 为材料中文名，fallbackIndex 为备用序号
 * 返回食材编号字符串
 */
function resolveIngredientIdByName(rawName, fallbackIndex) {
  var cleanName = String(rawName || "").trim();
  if (cleanName.length === 0) {
    return "custom_ing_" + String(fallbackIndex);
  }
  if (typeof INGREDIENT_NAME_TO_ID === "object" && INGREDIENT_NAME_TO_ID[cleanName]) {
    return INGREDIENT_NAME_TO_ID[cleanName];
  }
  if (typeof INGREDIENT_ALIAS_MAP === "object" && INGREDIENT_ALIAS_MAP[cleanName]) {
    var aliasedName = INGREDIENT_ALIAS_MAP[cleanName];
    if (typeof INGREDIENT_NAME_TO_ID === "object" && INGREDIENT_NAME_TO_ID[aliasedName]) {
      return INGREDIENT_NAME_TO_ID[aliasedName];
    }
  }
  var index = 0;
  for (index = 0; index < INGREDIENT_CATALOG_OPTIONS.length; index = index + 1) {
    var option = INGREDIENT_CATALOG_OPTIONS[index];
    if (option.name === cleanName || cleanName.indexOf(option.name) >= 0) {
      return option.id;
    }
  }
  return "custom_ing_" + String(fallbackIndex);
}

/*
 * 获取当天简短日期文本（MM-DD）
 * 返回格式化的月日字符串
 */
function formatTodayShortDate() {
  var now = new Date();
  var month = now.getMonth() + 1;
  var day = now.getDate();
  var monthText = String(month);
  var dayText = String(day);
  if (month < 10) {
    monthText = "0" + monthText;
  }
  if (day < 10) {
    dayText = "0" + dayText;
  }
  return monthText + "-" + dayText;
}

/*
 * 根据菜品编号在菜谱数组中查找完整菜谱对象
 * 参数 recipeList 为菜谱数组，recipeId 为目标编号
 * 返回匹配的菜谱对象，未命中时返回空值
 */
function findRecipeInList(recipeList, recipeId) {
  if (!Array.isArray(recipeList)) {
    return null;
  }
  var index = 0;
  for (index = 0; index < recipeList.length; index = index + 1) {
    if (recipeList[index].id === recipeId) {
      return recipeList[index];
    }
  }
  return null;
}

/*
 * 将公开库菜谱包装为首页列表与详情页通用的卡片数据对象
 * 参数 recipe 为源菜谱，userProfile 为口味画像，marketPrices 为菜价数组，servings 为当前人数
 * 返回完整包装后的推荐条目对象
 */
function wrapLibraryRecipeEntry(recipe, userProfile, marketPrices, servings) {
  var tasteMatch = computeTasteMatchScore(userProfile, recipe.tasteVector);
  var costInfo = estimateRecipeCost(recipe, marketPrices, servings);
  var nutritionInfo = calculateRecipeNutrition(recipe, servings);
  return {
    recipe: recipe,
    tasteMatch: tasteMatch,
    totalScore: tasteMatch,
    estimatedYuan: costInfo.estimatedYuan,
    hasPriceEstimate: costInfo.hasPriceEstimate,
    averageDeltaPercent: costInfo.averageDeltaPercent,
    perServingKcal: nutritionInfo.perServingKcal,
    hasNutritionData: nutritionInfo.hasReliableData,
    perServingProtein: nutritionInfo.perServingProtein
  };
}

/* 将用户填写的风味文字拆成标签，编辑和封面匹配使用同一份结果 */
function splitFlavorTags(text) {
  var cleanText = String(text || "").trim();
  if (cleanText.length === 0) {
    return [];
  }
  return cleanText.split(/\s+/);
}

/*
 * 优先显示菜谱耗时，缺少时长时显示做法类型
 * 参数 recipe 为菜谱对象
 * 返回清晰短文本
 */
function formatRecipeMinutesLabel(recipe) {
  if (!recipe) {
    return "";
  }
  if (recipe.cookMinutes !== null && recipe.cookMinutes !== undefined && recipe.cookMinutes > 0) {
    return recipe.cookMinutes + " 分钟";
  }
  if (recipe.sourceType === "yunyoujun") {
    return "视频教学";
  }
  if (Array.isArray(recipe.steps) && recipe.steps.length > 0) {
    return recipe.steps.length + " 步做法";
  }
  return "参考做法";
}

/*
 * 格式化预估菜价，缺少报价或克重时显示待估价
 * 参数 entry 为包装后的菜谱条目
 * 返回价格文本
 */
function formatRecipeCostLabel(entry) {
  if (!entry || !entry.hasPriceEstimate || entry.estimatedYuan === null || entry.estimatedYuan === undefined) {
    return "待估价";
  }
  return "¥" + Number(entry.estimatedYuan).toFixed(2);
}

/* 每个自动选菜入口都要求有文字做法，并排除导入时标记为待补的菜谱 */
function canRecommendRecipe(recipe) {
  if (recipe.reviewReason || recipe.cookable === false || !recipe.steps || !recipe.steps.length) {
    return false;
  }
  // 本机可能保存过旧版编辑器自动填入的示例步骤
  if (!recipe.sourceType) {
    for (var step of recipe.steps) {
      if (!step.action || /按习惯完成本步|补充这一步的烹调|热油下锅翻炒均匀调味出锅|参考教学视频或个人习惯/.test(step.action)) {
        return false;
      }
    }
  }
  return true;
}

/* 按食材和忌口筛选公开菜谱并追加到列表 */
function appendLibraryEntries(entries, recipes, avoidIds, ingredientId) {
  for (var index = 0; index < recipes.length; index = index + 1) {
    var recipe = recipes[index];
    if (avoidIds && hasAvoidedIngredient(recipe, avoidIds)) {
      continue;
    }
    if (matchesMarketIngredientFilter(recipe, ingredientId)) {
      entries.push({ recipe: recipe });
    }
  }
}

/* 标题保留版本信息，判断菜品类型和匹配旧菜名时只看末尾标记之前的部分 */
function recipeBaseTitle(name) {
  return String(name || "").trim().replace(/【[^【】]+版】$/, "");
}

/* 一次遍历同时应用搜索、菜品分类和两行筛选，「做过」只认下厨记录里的菜谱编号 */
function filterHomeRecipeEntries(rankedEntries, searchQuery, quickFilter, savedIds, category, personal, cookedCounts) {
  var selected = null;
  if (personal === "saved") {
    selected = new Set(savedIds);
  } else if (personal === "cooked") {
    selected = cookedCounts;
  }
  var keyword = normalizeSearchWords(String(searchQuery || "").trim());
  var result = [];
  var index = 0;

  for (index = 0; index < rankedEntries.length; index = index + 1) {
    var entry = rankedEntries[index];
    var recipe = entry.recipe;
    if (selected && !selected.has(recipe.id)) {
      continue;
    }
    if (personal === "custom" && !recipe.isCustom) {
      continue;
    }
    if (category === "视频教程") {
      var guide = findRecipeGuide(recipe);
      if (!recipe.videoId && (!guide || !guide.videoId)) {
        continue;
      }
    } else if (category && category !== "全部" && recipe.category !== category && recipeCuisine(recipe) !== category) {
      continue;
    }

    if (quickFilter === "new" && recipe.sourceType !== "everyday") {
      continue;
    }
    if (quickFilter === "beginner" && recipe.difficulty !== 1) {
      continue;
    }
    if (quickFilter === "fast") {
      var minutes = recipe.cookMinutes;
      if (minutes === null || minutes === undefined || minutes <= 0 || minutes > FAST_RECIPE_MINUTES) {
        continue;
      }
    }

    if (keyword && !getRecipeSearchText(recipe).includes(keyword)) {
      continue;
    }
    result.push(entry);
  }
  return result;
}
