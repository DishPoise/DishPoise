/* 用口味区间、菜价和难度计算推荐分，保留独立的忌口过滤和下厨反馈 */

var RANK_WEIGHT_CONFIG = {
  stockBonus: 20,
  recentPenalty: 9,
  completeBonus: 10,
  photoBonus: 4,
  budgetPenalty: 8,
  seasoningYuan: 0.35,
  tasteWeight: 0.48,
  priceWeight: 0.34,
  difficultyWeight: 0.18,
  basePriceCostCeiling: 32,
  feedbackStepSize: 10
};

var TASTE_DIMENSIONS = [
  { key: "savory", label: "咸鲜" },
  { key: "spicy", label: "香辣" },
  { key: "sweetSour", label: "酸甜" },
  { key: "light", label: "清淡" },
  { key: "wokAroma", label: "锅气" }
];

/* 分别保存自评的连续分数和手动选择的口味范围 */
var DEFAULT_USER_TASTE_PROFILE = {
  personalized: true,
  ranges: {},
  presetIds: [],
  hasFeedback: false,
  savory: 78,
  spicy: 45,
  sweetSour: 65,
  light: 72,
  wokAroma: 68,
  preferredMaxDifficulty: 2,
  avoidIngredientIds: []
};

var TASTE_LEVEL_GROUPS = [
  {
    key: "saltLevel",
    dimKey: "savory",
    label: "咸鲜",
    options: [
      { label: "少盐", value: 25 },
      { label: "适中", value: 63 },
      { label: "重口", value: 100 }
    ]
  },
  {
    key: "spiceLevel",
    dimKey: "spicy",
    label: "香辣",
    options: [
      { label: "不辣", value: 25 },
      { label: "微辣", value: 50 },
      { label: "中辣", value: 75 },
      { label: "重辣", value: 100 }
    ]
  },
  {
    key: "sweetLevel",
    dimKey: "sweetSour",
    label: "酸甜",
    options: [
      { label: "少甜", value: 25 },
      { label: "微甜", value: 63 },
      { label: "酸甜", value: 100 }
    ]
  },
  {
    key: "lightLevel",
    dimKey: "light",
    label: "清淡",
    options: [
      { label: "油润", value: 25 },
      { label: "适中", value: 63 },
      { label: "清淡", value: 100 }
    ]
  },
  {
    key: "styleLevel",
    dimKey: "wokAroma",
    label: "锅气",
    options: [
      { label: "蒸煮", value: 25 },
      { label: "小炒", value: 63 },
      { label: "爆炒", value: 100 }
    ]
  }
];

var TASTE_STYLE_PRESETS = [
  {
    id: "fresh_light",
    label: "清淡鲜甜",
    values: { savory: 63, spicy: 25, sweetSour: 63, light: 100, wokAroma: 25 }
  },
  {
    id: "home_classic",
    label: "家常下饭",
    values: { savory: 63, spicy: 50, sweetSour: 63, light: 63, wokAroma: 63 }
  },
  {
    id: "spicy_wok",
    label: "香辣锅气",
    values: { savory: 100, spicy: 100, sweetSour: 25, light: 25, wokAroma: 100 }
  },
  {
    id: "fit_protein",
    label: "少油高蛋白",
    values: { savory: 25, spicy: 25, sweetSour: 25, light: 100, wokAroma: 25 }
  }
];

var AVOID_INGREDIENT_OPTIONS = [
  { id: "shrimp", label: "虾仁" },
  { id: "sea_bass", label: "鱼类" },
  { id: "green_pepper", label: "青椒" },
  { id: "garlic", label: "大蒜" },
  { id: "pork_loin", label: "猪肉" },
  { id: "tomato", label: "番茄" }
];

var FEEDBACK_TAG_OPTIONS = [
  { id: "just_right", label: "合胃口" },
  { id: "too_salty", label: "有点咸" },
  { id: "too_bland", label: "偏淡了" },
  { id: "too_spicy", label: "有点辣" },
  { id: "want_spicier", label: "不够辣" }
];

/*
 * 根据当日菜价表查找单个食材每斤价格
 * 参数 ingredientId 为食材编号，marketList 为当日菜价数组
 * 返回对应价格对象，未收录调料返回 null
 */
function findMarketPriceItem(ingredientId, marketList) {
  var index = 0;
  for (index = 0; index < marketList.length; index = index + 1) {
    var row = marketList[index];
    if (row.id === ingredientId) {
      return row;
    }
  }
  return null;
}

/*
 * 估算整道菜按当日菜价采购的成本与平均涨跌幅
 * 参数 recipe 为菜谱对象，marketList 为当日菜价数组，targetServings 为人数
 * 返回估算总价（元）、是否可估算标识和主料平均涨跌幅
 */
function estimateRecipeCost(recipe, marketList, targetServings) {
  var baseServings = recipe.baseServings;
  if (!baseServings || baseServings <= 0) {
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
    if (item.grams === null || item.grams === undefined || Number(item.grams) <= 0) {
      if (item.isMain) {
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
    var priceRow = findMarketPriceItem(item.id, marketList);

    if (priceRow && grams > 0) {
      pricedWeightedCount = pricedWeightedCount + 1;
      var jinWeight = grams / 500;
      totalCost = totalCost + jinWeight * priceRow.pricePerJin;
      if (item.isMain) {
        deltaSum = deltaSum + priceRow.changePercent;
        pricedMainCount = pricedMainCount + 1;
      }
    } else if (item.isMain) {
      missingMain = true;
    } else if (grams > 0) {
      /* 仅当食材本身有明确克重时才加入基础调味小额摊销 */
      totalCost = totalCost + RANK_WEIGHT_CONFIG.seasoningYuan;
    }
  }

  if (pricedWeightedCount === 0 || missingMain) {
    return {
      estimatedYuan: null,
      hasPriceEstimate: false,
      averageDeltaPercent: 0
    };
  }

  var averageDelta = 0;
  if (pricedMainCount > 0) {
    averageDelta = Math.round(deltaSum / pricedMainCount);
  }

  var roundedCost = Math.round(totalCost * 10) / 10;
  return {
    estimatedYuan: roundedCost,
    hasPriceEstimate: true,
    averageDeltaPercent: averageDelta
  };
}

/*
 * 获取单条食材的忌口大类编号，优先使用自带 avoidGroup，其次查统一词典
 * 参数 item 为食材对象
 * 返回忌口大类编号或空字符串
 */
function getIngredientAvoidGroup(item) {
  if (!item) {
    return "";
  }
  if (/^(泡红椒|红辣椒|小米椒|韩式辣酱|辣椒油|甜辣酱|剁椒|豆瓣酱)$/.test(item.name)) {
    return "green_pepper";
  }
  if (item.avoidGroup) {
    return item.avoidGroup;
  }
  if (typeof INGREDIENT_AVOID_GROUPS === "object" && INGREDIENT_AVOID_GROUPS[item.id]) {
    return INGREDIENT_AVOID_GROUPS[item.id];
  }
  return "";
}

/*
 * 检查菜谱是否包含用户忌口食材（兼容精准食材编号与忌口大类映射）
 * 参数 recipe 为菜谱对象，avoidIds 为忌口食材编号列表
 * 返回布尔值，包含忌口返回 true
 */
function hasAvoidedIngredient(recipe, avoidIds) {
  if (!Array.isArray(avoidIds) || avoidIds.length === 0) {
    return false;
  }
  var index = 0;
  for (index = 0; index < recipe.ingredients.length; index = index + 1) {
    var item = recipe.ingredients[index];
    var itemId = item.id;
    var avoidGroup = getIngredientAvoidGroup(item);
    var avoidIndex = 0;
    for (avoidIndex = 0; avoidIndex < avoidIds.length; avoidIndex = avoidIndex + 1) {
      var avoidId = avoidIds[avoidIndex];
      if (itemId === avoidId || (avoidGroup && avoidGroup === avoidId)) {
        return true;
      }
    }
  }
  return false;
}

/*
 * 判断菜谱是否包含今日特价页选中的筛选食材
 * 参数 recipe 为菜谱对象，filterIngredientId 为筛选食材编号
 * 返回布尔值
 */
function matchesMarketIngredientFilter(recipe, filterIngredientId) {
  if (!filterIngredientId) {
    return true;
  }
  var ingIndex = 0;
  for (ingIndex = 0; ingIndex < recipe.ingredients.length; ingIndex = ingIndex + 1) {
    var item = recipe.ingredients[ingIndex];
    var avoidGroup = getIngredientAvoidGroup(item);
    if (item.id === filterIngredientId || (avoidGroup && avoidGroup === filterIngredientId)) {
      return true;
    }
  }
  return false;
}

/*
 * 综合排序比较函数（按总分从高到低排列）
 * 参数 leftItem 和 rightItem 为带评分的菜谱包装对象
 * 返回排序比较值
 */
function compareRankedRecipes(leftItem, rightItem) {
  return rightItem.totalScore - leftItem.totalScore;
}

/*
 * 根据用户口味、当日菜价、忌口与筛选食材对菜谱进行实时综合排序
 * 参数 recipes 为菜谱数组，userProfile 为用户偏好，marketList 为当日菜价，filterIngredientId 为可选筛选食材
 * 返回排好序的推荐卡片数据列表
 */
function rankRecipesForUser(recipes, userProfile, marketList, filterIngredientId, preferences) {
  var options = preferences || {};
  var servings = options.servings || BASE_SERVINGS_DEFAULT;
  var recent = options.recent || [];
  var stock = options.stock || {};
  var hasStock = Object.keys(stock).length > 0;
  var tasteRules = buildTasteRules(userProfile);
  var scoredList = [];
  var index = 0;

  for (index = 0; index < recipes.length; index = index + 1) {
    var recipe = recipes[index];

    if (hasAvoidedIngredient(recipe, userProfile.avoidIngredientIds)) {
      continue;
    }

    if (!matchesMarketIngredientFilter(recipe, filterIngredientId)) {
      continue;
    }

    var tasteMatch = scoreTasteRules(tasteRules, recipe.tasteVector);
    var costInfo = estimateRecipeCost(recipe, marketList, servings);
    var match = { found: 0, total: 0 };
    if (hasStock) {
      match = stockMatch(recipe, stock);
    }

    var rawPriceScore = 70;
    if (costInfo.hasPriceEstimate && costInfo.estimatedYuan !== null) {
      rawPriceScore = 100 - (costInfo.estimatedYuan / RANK_WEIGHT_CONFIG.basePriceCostCeiling) * 55;
      if (costInfo.averageDeltaPercent < 0) {
        rawPriceScore = rawPriceScore + Math.abs(costInfo.averageDeltaPercent) * 0.9;
      }
      if (rawPriceScore > 100) {
        rawPriceScore = 100;
      }
      if (rawPriceScore < 35) {
        rawPriceScore = 35;
      }
    }

    var difficultyScore = 100;
    if (recipe.difficulty !== null && recipe.difficulty > userProfile.preferredMaxDifficulty) {
      difficultyScore = 62;
    }

    /* 用户没有限定口味时，把这部分权重按原比例分给价格和难度 */
    var pricePart = rawPriceScore * RANK_WEIGHT_CONFIG.priceWeight;
    var difficultyPart = difficultyScore * RANK_WEIGHT_CONFIG.difficultyWeight;
    var weightedTotal = pricePart + difficultyPart;
    if (tasteMatch === null) {
      var remainingWeight = RANK_WEIGHT_CONFIG.priceWeight + RANK_WEIGHT_CONFIG.difficultyWeight;
      weightedTotal = weightedTotal / remainingWeight;
    } else {
      weightedTotal = weightedTotal + tasteMatch * RANK_WEIGHT_CONFIG.tasteWeight;
    }

    if (match.total > 0) {
      weightedTotal = weightedTotal + RANK_WEIGHT_CONFIG.stockBonus * match.found / match.total;
    }
    if (recent.includes(recipe.id)) {
      weightedTotal = weightedTotal - RANK_WEIGHT_CONFIG.recentPenalty;
    }
    var photo = recipe.image || PHOTO_CREDITS[recipe.name];
    if (photo && !String(recipe.image).includes("images/covers/")) {
      weightedTotal = weightedTotal + RANK_WEIGHT_CONFIG.photoBonus;
    }
    var hasPortions = recipe.baseServings || !recipe.sourceType;
    if (recipe.steps.length && recipe.cookMinutes && hasPortions) {
      weightedTotal = weightedTotal + RANK_WEIGHT_CONFIG.completeBonus;
    }
    if (!recipe.steps.length) {
      weightedTotal = weightedTotal - RANK_WEIGHT_CONFIG.completeBonus;
    }
    if (options.budget && costInfo.estimatedYuan > options.budget) {
      weightedTotal = weightedTotal - RANK_WEIGHT_CONFIG.budgetPenalty;
    }

    scoredList.push({
      recipe: recipe,
      totalScore: Math.round(weightedTotal),
      tasteMatch: tasteMatch,
      estimatedYuan: costInfo.estimatedYuan,
      hasPriceEstimate: costInfo.hasPriceEstimate,
      averageDeltaPercent: costInfo.averageDeltaPercent,
      stockMatch: match
    });
  }

  scoredList.sort(compareRankedRecipes);
  return scoredList;
}

/*
 * 根据菜品契合度、菜价走势与营养表现，提炼 2-3 个醒目的推荐理由徽章
 * 参数 rankedEntry 为排序后的菜谱条目
 * 返回理由字符串数组
 */
function buildMatchHighlightTags(rankedEntry) {
  var tags = [];
  if (rankedEntry.stockMatch && rankedEntry.stockMatch.found > 0) {
    tags.push("冰箱已有 " + rankedEntry.stockMatch.found + " 种食材");
  }
  if (rankedEntry.tasteMatch >= 88) {
    tags.push("非常合你胃口");
  } else if (rankedEntry.tasteMatch >= 78) {
    tags.push("口味契合");
  }
  if (rankedEntry.averageDeltaPercent <= -8) {
    tags.push("主料参考降幅 " + Math.abs(rankedEntry.averageDeltaPercent) + "%");
  }
  if (rankedEntry.hasNutritionData && rankedEntry.proteinGrams >= 35) {
    tags.push("高蛋白");
  } else if (rankedEntry.recipe.cookMinutes !== null && rankedEntry.recipe.cookMinutes > 0 && rankedEntry.recipe.cookMinutes <= 12) {
    tags.push("快手菜");
  }
  if (tags.length === 0) {
    tags.push("家常推荐");
  }
  return tags;
}

/*
 * 将数值安全限制在指定区间内
 * 参数 value 为原值，minVal 为最小值，maxVal 为最大值
 * 返回钳位后的整数值
 */
function clampTasteValue(value, minVal, maxVal) {
  var rounded = Math.round(value);
  if (rounded < minVal) {
    return minVal;
  }
  if (rounded > maxVal) {
    return maxVal;
  }
  return rounded;
}

/* 将自评保存到独立的学习分值，手动选择的区间和忌口保留原样 */
function applyCookingFeedbackToProfile(currentProfile, recipe, ratingStars, feedbackTags) {
  var nextProfile = clonePlainData(currentProfile);
  nextProfile.hasFeedback = true;
  var tags = feedbackTags;
  if (!Array.isArray(tags)) {
    tags = [feedbackTags];
  }
  var direction = 0;
  if (ratingStars >= 4) {
    direction = 0.22;
  } else if (ratingStars > 0 && ratingStars <= 2) {
    direction = -0.18;
  }

  if (direction !== 0 && recipe.tasteVector) {
    var index = 0;
    for (index = 0; index < TASTE_DIMENSIONS.length; index = index + 1) {
      var dimKey = TASTE_DIMENSIONS[index].key;
      if (!Number.isFinite(recipe.tasteVector[dimKey])) {
        continue;
      }
      var diff = recipe.tasteVector[dimKey] - nextProfile[dimKey];
      var shifted = nextProfile[dimKey] + diff * direction;
      nextProfile[dimKey] = clampTasteValue(shifted, 25, 100);
    }
  }

  var step = RANK_WEIGHT_CONFIG.feedbackStepSize;
  if (tags.includes("too_salty")) {
    nextProfile.savory = clampTasteValue(nextProfile.savory - step, 25, 100);
    nextProfile.light = clampTasteValue(nextProfile.light + step, 25, 100);
  } else if (tags.includes("too_bland")) {
    nextProfile.savory = clampTasteValue(nextProfile.savory + step, 25, 100);
    nextProfile.wokAroma = clampTasteValue(nextProfile.wokAroma + 6, 25, 100);
  }
  if (tags.includes("too_spicy")) {
    nextProfile.spicy = clampTasteValue(nextProfile.spicy - step, 25, 100);
    nextProfile.light = clampTasteValue(nextProfile.light + 6, 25, 100);
  } else if (tags.includes("want_spicier")) {
    nextProfile.spicy = clampTasteValue(nextProfile.spicy + step, 25, 100);
  }

  return nextProfile;
}

/* 雷达图沿每条轴显示用户选中的各档，未设置的轴留空 */
function buildRadarDataPoints(profile, centerX, centerY, maxRadius) {
  var ranges = activeTasteRanges(profile);
  var points = [];
  for (var index = 0; index < TASTE_LEVEL_GROUPS.length; index = index + 1) {
    var group = TASTE_LEVEL_GROUPS[index];
    var range = ranges[group.key];
    if (!range) {
      continue;
    }
    var angle = (Math.PI * 2 * index) / TASTE_LEVEL_GROUPS.length - Math.PI / 2;
    for (var level = range[0]; level <= range[1]; level = level + 1) {
      var radius = maxRadius * group.options[level].value / TASTE_SCORE_MAX;
      var horizontal = centerX + Math.cos(angle) * radius;
      var vertical = centerY + Math.sin(angle) * radius;
      points.push({
        key: group.key + "_" + level,
        cx: horizontal.toFixed(1),
        cy: vertical.toFixed(1)
      });
    }
  }
  return points;
}

/*
 * 计算五维风味雷达多边形顶点坐标字符串
 * 参数 profile 为口味对象，centerX 和 centerY 为圆心，maxRadius 为半径
 * 返回 SVG points 字符串
 */
function buildRadarPolygonPoints(profile, centerX, centerY, maxRadius) {
  /* 五项各选一档时把五个点连成面，其他情况逐档标点 */
  for (var group of TASTE_LEVEL_GROUPS) {
    if (resolveTasteLevelIndex(group.key, profile) < 0) {
      return "";
    }
  }
  var dataPoints = buildRadarDataPoints(profile, centerX, centerY, maxRadius);
  var coords = [];
  var idx = 0;
  for (idx = 0; idx < dataPoints.length; idx = idx + 1) {
    coords.push(dataPoints[idx].cx + "," + dataPoints[idx].cy);
  }
  return coords.join(" ");
}

/*
 * 计算雷达图同心背景五边形顶点坐标字符串
 * 参数 ratio 为缩放比例，centerX 和 centerY 为圆心，maxRadius 为半径
 * 返回 SVG points 字符串
 */
function buildRadarGridPoints(ratio, centerX, centerY, maxRadius) {
  var coords = [];
  var total = TASTE_DIMENSIONS.length;
  var idx = 0;
  for (idx = 0; idx < total; idx = idx + 1) {
    var angle = (Math.PI * 2 * idx) / total - Math.PI / 2;
    var px = centerX + Math.cos(angle) * maxRadius * ratio;
    var py = centerY + Math.sin(angle) * maxRadius * ratio;
    coords.push(px.toFixed(1) + "," + py.toFixed(1));
  }
  return coords.join(" ");
}

/*
 * 计算五维风味雷达的坐标轴终点与文字标签位置
 * 参数 centerX 和 centerY 为圆心，maxRadius 为半径
 * 返回包含轴线终点与标签坐标的对象数组
 */
function buildRadarAxisLines(centerX, centerY, maxRadius) {
  var list = [];
  var total = TASTE_DIMENSIONS.length;
  var idx = 0;
  for (idx = 0; idx < total; idx = idx + 1) {
    var dim = TASTE_DIMENSIONS[idx];
    var angle = (Math.PI * 2 * idx) / total - Math.PI / 2;
    var endX = centerX + Math.cos(angle) * maxRadius;
    var endY = centerY + Math.sin(angle) * maxRadius;
    var labelX = centerX + Math.cos(angle) * (maxRadius + 18);
    var labelY = centerY + Math.sin(angle) * (maxRadius + 16);
    list.push({
      key: dim.key,
      label: dim.label,
      x: endX.toFixed(1),
      y: endY.toFixed(1),
      labelX: labelX.toFixed(1),
      labelY: labelY.toFixed(1)
    });
  }
  return list;
}

/*
 * 按反馈编号获取口语化中文标签
 * 参数 tagId 为反馈编号
 * 返回中文标签
 */
function getFeedbackLabelById(tagId) {
  var idx = 0;
  for (idx = 0; idx < FEEDBACK_TAG_OPTIONS.length; idx = idx + 1) {
    if (FEEDBACK_TAG_OPTIONS[idx].id === tagId) {
      return FEEDBACK_TAG_OPTIONS[idx].label;
    }
  }
  return "只评星级";
}
