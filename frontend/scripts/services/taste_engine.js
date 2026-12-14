/* 口味选项、忌口分组和下厨评价共用的参数 */
// 好评让口味分向这道菜靠近，低分让它远离。权重表示每次调整差距的比例
var FEEDBACK_RULES = {
  highStars: 4,
  lowStars: 2,
  positiveWeight: 0.22,
  negativeWeight: -0.18,
  // 手选评价标签时，直接相关的维度走大步，间接相关的维度只稍作调整
  directStep: 10,
  relatedStep: 6,
  minScore: 25,
  maxScore: 100
};

// 首页理由只用于说明推荐结果，不参与排序。降价按百分比计，蛋白质按整道菜的克数计
var HIGHLIGHT_RULES = {
  excellent: 88,
  good: 78,
  priceDrop: -8,
  // 沿用原先两人份 35 克的参考量，改按每人计算
  perServingProtein: 17.5,
  quickMinutes: 12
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
  learnFromMeals: true,
  likedDishIds: [],
  enjoyedCookingIds: [],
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

var AVOID_INGREDIENT_OPTIONS = CREATION_RULES.avoidOptions;
// 同一份规则供内置菜、私房菜和自创校验使用，只编译一次
var AVOID_PATTERNS = new Map();
for (var avoidOption of AVOID_INGREDIENT_OPTIONS) {
  AVOID_PATTERNS.set(avoidOption.id, new RegExp(avoidOption.pattern));
}

var FEEDBACK_TAG_OPTIONS = [
  { id: "just_right", label: "合胃口" },
  { id: "too_salty", label: "有点咸" },
  { id: "too_bland", label: "偏淡了" },
  { id: "too_spicy", label: "有点辣" },
  { id: "want_spicier", label: "不够辣" }
];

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
      var pattern = AVOID_PATTERNS.get(avoidId);
      if (itemId === avoidId || avoidGroup === avoidId || (pattern && pattern.test(item.name))) {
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
    if (marketFoodId(item) === filterIngredientId) {
      return true;
    }
  }
  return false;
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
  if (rankedEntry.tasteMatch >= HIGHLIGHT_RULES.excellent) {
    tags.push("非常合你胃口");
  } else if (rankedEntry.tasteMatch >= HIGHLIGHT_RULES.good) {
    tags.push("口味契合");
  }
  if (rankedEntry.averageDeltaPercent <= HIGHLIGHT_RULES.priceDrop) {
    tags.push("主料参考降幅 " + Math.abs(rankedEntry.averageDeltaPercent) + "%");
  }
  var minutes = rankedEntry.recipe.cookMinutes;
  if (rankedEntry.hasNutritionData && rankedEntry.perServingProtein >= HIGHLIGHT_RULES.perServingProtein) {
    tags.push("每人约 " + rankedEntry.perServingProtein + " 克蛋白质");
  } else if (minutes > 0 && minutes <= HIGHLIGHT_RULES.quickMinutes) {
    tags.push("快手菜");
  }
  if (tags.length === 0) {
    tags.push("家常推荐");
  }
  return tags;
}

/* 新增和撤销评价都按相同范围取整，避免累计误差改变口味档位 */
function clampTasteValue(value) {
  var rounded = Math.round(value);
  return Math.max(FEEDBACK_RULES.minScore, Math.min(FEEDBACK_RULES.maxScore, rounded));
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
  if (ratingStars >= FEEDBACK_RULES.highStars) {
    direction = FEEDBACK_RULES.positiveWeight;
  } else if (ratingStars > 0 && ratingStars <= FEEDBACK_RULES.lowStars) {
    direction = FEEDBACK_RULES.negativeWeight;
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
      nextProfile[dimKey] = clampTasteValue(shifted);
    }
  }

  var step = FEEDBACK_RULES.directStep;
  if (tags.includes("too_salty")) {
    nextProfile.savory = clampTasteValue(nextProfile.savory - step);
    nextProfile.light = clampTasteValue(nextProfile.light + step);
  } else if (tags.includes("too_bland")) {
    nextProfile.savory = clampTasteValue(nextProfile.savory + step);
    nextProfile.wokAroma = clampTasteValue(nextProfile.wokAroma + FEEDBACK_RULES.relatedStep);
  }
  if (tags.includes("too_spicy")) {
    nextProfile.spicy = clampTasteValue(nextProfile.spicy - step);
    nextProfile.light = clampTasteValue(nextProfile.light + FEEDBACK_RULES.relatedStep);
  } else if (tags.includes("want_spicier")) {
    nextProfile.spicy = clampTasteValue(nextProfile.spicy + step);
  }

  return nextProfile;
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
