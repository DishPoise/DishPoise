/* 本地持久化与菜谱增删改/账号配置管理服务 */

// 口味保存格式变化时更新这个编号，让旧用户的选择能按原来的含义迁移
var TASTE_PROFILE_SCHEMA_VERSION = 5;

// 旧版新建菜谱表单会预填三种食材、两条通用做法
var OLD_TOMATO_NAMES = /^(番茄|西红柿)炒(鸡)?蛋$/;
var OLD_TOMATO_FOODS = [
  { id: "tomato", name: "番茄", grams: 260 },
  { id: "egg", name: "鲜鸡蛋", grams: 120 },
  { id: "salt", name: "食盐", grams: 3 }
];

// 旧版四道原始菜谱的校验值，用户改过任一字段就保留本机版本
var PREVIOUS_DISH_CHECKSUMS = {
  steamed_bass: [2696109691, 809436392, 4013779935],
  tomato_egg: [671400442, 2949288124, 3534892535, 3951096514],
  garlic_broccoli: [858724189, 1555698254],
  spicy_pork: [1455361962, 3061027081]
};

/* 个人资料表单和本地存储使用相同的字段长度与人数范围 */
var PROFILE_LIMITS = {
  nickname: 12,
  biography: 30,
  maxUsernameLength: 15,
  minPasswordLength: 6,
  maxPasswordLength: 128,
  // 人数和每日预算的上下限同时用于设置表单、读取旧数据和推荐计算，预算单位为元
  minServings: 1,
  maxServings: 12,
  budgetStep: 5,
  minBudget: 10,
  maxBudget: 200
};

// 这些键对应原有的本机资料，改名时要一起迁移旧数据
var STORAGE_KEYS = {
  recipes: "zaowei_recipes_store_v2",
  profile: "zaowei_user_taste_profile_v2",
  account: "zaowei_user_account_v2",
  savedIds: "zaowei_saved_recipes_v2",
  cookHistory: "zaowei_cook_history_v2"
};

/* 用户头像可选的 4 种暖意宣纸色板 */
var PROFILE_AVATAR_THEMES = [
  { id: "terracotta", label: "灶陶红", bgColor: "#FCECE4", borderColor: "#E6B49D", textColor: "#B44A28" },
  { id: "sage", label: "竹叶青", bgColor: "#EAF3EA", borderColor: "#B5D2B8", textColor: "#2E7852" },
  { id: "amber", label: "焦糖杏", bgColor: "#FCF2DF", borderColor: "#E7C591", textColor: "#A66316" },
  { id: "celadon", label: "月白青", bgColor: "#EAF2F3", borderColor: "#B2CFD3", textColor: "#336B73" }
];

/* 性别、年龄段和家庭结构用于个人资料展示，不参与菜谱打分 */
var PROFILE_GENDER_OPTIONS = [
  { value: "unspecified", label: "保密" },
  { value: "female", label: "女" },
  { value: "male", label: "男" }
];

var PROFILE_AGE_GROUP_OPTIONS = [
  { value: "unspecified", label: "不填写" },
  { value: "under_25", label: "25岁以下" },
  { value: "25_34", label: "25-34岁" },
  { value: "35_44", label: "35-44岁" },
  { value: "45_59", label: "45-59岁" },
  { value: "60_plus", label: "60岁以上" }
];

var PROFILE_HOUSEHOLD_OPTIONS = [
  { value: "solo", label: "一人食" },
  { value: "couple", label: "二人世界" },
  { value: "family_three", label: "三口之家" },
  { value: "family_multi", label: "多代同堂" },
  { value: "shared", label: "合租拼餐" }
];

// 熟练度编号对应推荐模块里的难度评分表
var PROFILE_SKILL_OPTIONS = [
  { value: "beginner", label: "厨房新手" },
  { value: "intermediate", label: "家常熟手" },
  { value: "expert", label: "料理达人" }
];

// 每个目标编号在推荐模块中对应一种比较方法，修改显示文字不会改变排序规则
var PROFILE_DIETARY_GOAL_OPTIONS = [
  { value: "balanced", label: "均衡家常" },
  { value: "fat_loss", label: "控卡减脂" },
  { value: "muscle_gain", label: "高蛋白增肌" },
  { value: "low_sugar", label: "控糖清淡" },
  { value: "budget_first", label: "省钱实惠" }
];

// 初次使用和重置时采用相同的默认值，读取旧资料时也用它补齐缺少的选项
var DEFAULT_ACCOUNT_STATE = {
  isLoggedIn: false,
  nickname: "厨房体验官",
  username: "",
  avatarColor: "terracotta",
  avatarPhoto: "",
  bio: "",
  regionProvince: "北京市",
  regionCity: "北京市",
  regionCode: "110100",
  regionSource: "default",
  gender: "unspecified",
  ageGroup: "unspecified",
  householdType: "couple",
  cookingSkillLevel: "beginner",
  dietaryGoal: "balanced",
  allowAnonymousStats: true,
  defaultServings: 2,
  dailyBudgetYuan: 35
};

// 初次打开时用来展示记录样式，开启厨房同步时会跳过这些示例
var DEFAULT_COOK_HISTORY_LIST = [
  {
    recipeId: "tomato_egg",
    recipeName: "鲜汁番茄炒蛋",
    dateText: "11-28",
    stars: 5,
    feedbackLabel: "合胃口"
  },
  {
    recipeId: "garlic_broccoli",
    recipeName: "蒜蓉虾仁西蓝花",
    dateText: "11-26",
    stars: 4,
    feedbackLabel: "偏淡了"
  }
];

/* 按旧版菜谱保存时的字段顺序计算校验值 */
function dishChecksum(recipe) {
  var text = JSON.stringify(recipe);
  var checksum = 0;
  for (var index = 0; index < text.length; index = index + 1) {
    checksum = (checksum * 31 + text.charCodeAt(index)) % 4294967296;
  }
  return checksum;
}

/* 同时核对菜名、食材和两条默认步骤，保留用户改过的配方 */
function isOldTomatoForm(dish) {
  if (!dish || !OLD_TOMATO_NAMES.test(dish.name)) {
    return false;
  }
  if (!Array.isArray(dish.steps) || dish.steps.length !== 2) {
    return false;
  }
  var prepare = dish.steps[0];
  var cook = dish.steps[1];
  if (!prepare || !cook) {
    return false;
  }
  if (dish.baseServings && dish.baseServings !== 2) {
    return false;
  }
  if (prepare.title !== "备料切配" || prepare.action !== "洗净并切好主要食材。") {
    return false;
  }
  if (cook.title !== "下锅翻炒" || cook.action !== "热油下锅翻炒均匀调味出锅。") {
    return false;
  }
  if (prepare.heat !== "常温备料" || cook.heat !== "中大火") {
    return false;
  }
  if (prepare.timerSeconds !== 0 || cook.timerSeconds !== 90 || prepare.parallelTip || cook.parallelTip) {
    return false;
  }
  if (!Array.isArray(dish.ingredients) || dish.ingredients.length !== OLD_TOMATO_FOODS.length) {
    return false;
  }
  for (var original of OLD_TOMATO_FOODS) {
    var food = findRecipeInList(dish.ingredients, original.id);
    if (!food || food.name !== original.name || food.grams !== original.grams) {
      return false;
    }
  }
  return true;
}

/* 只更新旧表单的占位做法和缺少的用油量，原编号、封面和笔记继续使用 */
function completeTomatoForm(dish) {
  dish.steps = clonePlainData(TWO_STEP_TOMATO);
  dish.ingredients.push({ id: "cooking_oil", name: "食用油", grams: 15, isMain: false });
}

/* 原位替换旧版样例，已删除的菜谱保持删除状态 */
function upgradeOriginalDishes(recipes) {
  var changed = false;
  for (var index = 0; index < recipes.length; index = index + 1) {
    var dish = recipes[index];
    if (isOldTomatoForm(dish)) {
      completeTomatoForm(dish);
      changed = true;
      continue;
    }
    if (!dish || dish.isCustom || !PREVIOUS_DISH_CHECKSUMS[dish.id]) {
      continue;
    }
    var versions = PREVIOUS_DISH_CHECKSUMS[dish.id];
    if (Array.isArray(versions) && versions.includes(dishChecksum(dish))) {
      var replacement = findRecipeInList(RECIPES_DATA, dish.id);
      if (replacement) {
        recipes[index] = clonePlainData(replacement);
        changed = true;
      }
    }
  }
  return changed;
}

/*
 * 安全读取本地存储 JSON 数据
 * 参数 key 为存储键名
 * 返回解析后的对象，失败返回 null
 */
function readStoredJson(key) {
  try {
    var rawText = window.localStorage.getItem(key);
    if (rawText) {
      return JSON.parse(rawText);
    }
  } catch (err) {
    /* 无痕或受限浏览器静默降级 */
  }
  return null;
}

/*
 * 安全写入本地存储 JSON 数据
 * 参数 key 为存储键名，value 为待存储对象，写入成功返回 true
 */
function writeStoredJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    return false;
  }
}

/*
 * 深拷贝数组或纯数据对象，避免修改初始常量
 * 参数 sourceData 为源对象
 * 返回独立拷贝副本
 */
function clonePlainData(sourceData) {
  return JSON.parse(JSON.stringify(sourceData));
}

/*
 * 自动升级本地缓存菜谱中的旧版 SVG 封面为新版水彩品类封面
 * 参数 recipeList 为待检查的菜谱数组
 * 返回是否发生了旧图迁移的布尔值
 */
function migrateLegacyRecipeCovers(recipeList) {
  if (!Array.isArray(recipeList) || typeof isLegacySvgCoverUrl !== "function") {
    return false;
  }
  var hasChanged = false;
  var idx = 0;
  for (idx = 0; idx < recipeList.length; idx = idx + 1) {
    var recipeItem = recipeList[idx];
    if (recipeItem && isLegacySvgCoverUrl(recipeItem.image)) {
      recipeItem.image = "";
      recipeItem.image = resolveRecipeDisplayImage(recipeItem);
      hasChanged = true;
    }
  }
  return hasChanged;
}

/*
 * 加载当前菜谱主库（支持用户增删改后的持久化结果，并自动迁移旧版 SVG 封面）
 * 返回菜谱数组
 */
function loadUserRecipesList() {
  var stored = readStoredJson(STORAGE_KEYS.recipes);
  if (Array.isArray(stored) && stored.length > 0) {
    var upgraded = upgradeOriginalDishes(stored);
    var migrated = migrateLegacyRecipeCovers(stored);
    if (migrated || upgraded) {
      saveUserRecipesList(stored);
    }
    return stored;
  }
  return clonePlainData(RECIPES_DATA);
}

/*
 * 保存菜谱主库到本地存储
 * 参数 recipeList 为最新菜谱数组
 */
function saveUserRecipesList(recipeList) {
  return saveKitchenPart("recipes", STORAGE_KEYS.recipes, recipeList);
}

/* 人数和预算在加载、保存以及排序时沿用同一组有效范围 */
function boundedPreference(value, minimum, maximum, fallback) {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(maximum, Math.max(minimum, Math.round(value)));
}

/* 份数必须是正整数 */
function validServingCount(value) {
  return boundedPreference(value, PROFILE_LIMITS.minServings, PROFILE_LIMITS.maxServings, DEFAULT_ACCOUNT_STATE.defaultServings);
}

/* 预算按设置页允许的金额区间保存 */
function validDailyBudget(value) {
  return boundedPreference(value, PROFILE_LIMITS.minBudget, PROFILE_LIMITS.maxBudget, DEFAULT_ACCOUNT_STATE.dailyBudgetYuan);
}

/* 只接受设置页中可选的选项，旧值不再存在时使用默认值 */
function profileOption(choices, value, fallback) {
  for (var option of choices) {
    if (typeof value === "string" && (option.value === value || option.id === value)) {
      return value;
    }
  }
  return fallback;
}

/*
 * 把历史或半完整的账号配置补全为最新版本结构，避免老缓存字段缺失
 * 参数 rawAccount 为本地读取到的原始账号对象
 * 返回完整规范的账号配置对象
 */
function normalizeUserAccountState(rawAccount) {
  var result = clonePlainData(DEFAULT_ACCOUNT_STATE);
  if (!rawAccount || typeof rawAccount !== "object") {
    return result;
  }
  if (rawAccount.nickname && String(rawAccount.nickname).trim().length > 0) {
    var nickname = String(rawAccount.nickname).trim();
    result.nickname = nickname.slice(0, PROFILE_LIMITS.nickname);
  }
  if (!rawAccount.isLoggedIn) {
    result.avatarPhoto = validAvatar(rawAccount.avatarPhoto);
  }
  result.avatarColor = profileOption(PROFILE_AVATAR_THEMES, rawAccount.avatarColor, result.avatarColor);
  if (typeof rawAccount.bio === "string") {
    result.bio = rawAccount.bio.slice(0, PROFILE_LIMITS.biography);
  }
  if (rawAccount.regionProvince) {
    result.regionProvince = String(rawAccount.regionProvince);
  }
  if (rawAccount.regionCity) {
    result.regionCity = String(rawAccount.regionCity);
  }
  if (rawAccount.regionCode) {
    result.regionCode = String(rawAccount.regionCode);
  }
  if (rawAccount.regionSource) {
    result.regionSource = String(rawAccount.regionSource);
  }
  result.gender = profileOption(PROFILE_GENDER_OPTIONS, rawAccount.gender, result.gender);
  result.ageGroup = profileOption(PROFILE_AGE_GROUP_OPTIONS, rawAccount.ageGroup, result.ageGroup);
  result.householdType = profileOption(PROFILE_HOUSEHOLD_OPTIONS, rawAccount.householdType, result.householdType);
  result.cookingSkillLevel = profileOption(PROFILE_SKILL_OPTIONS, rawAccount.cookingSkillLevel, result.cookingSkillLevel);
  result.dietaryGoal = profileOption(PROFILE_DIETARY_GOAL_OPTIONS, rawAccount.dietaryGoal, result.dietaryGoal);
  if (typeof rawAccount.allowAnonymousStats === "boolean") {
    result.allowAnonymousStats = rawAccount.allowAnonymousStats;
  }
  result.defaultServings = validServingCount(rawAccount.defaultServings);
  result.dailyBudgetYuan = validDailyBudget(rawAccount.dailyBudgetYuan);
  return result;
}

/*
 * 根据选项值和字典数组查找展示用中文标签
 * 参数 optionList 为选项数组，value 为目标值，fallbackLabel 为默认文案
 * 返回中文标签字符串
 */
function findProfileOptionLabel(optionList, value, fallbackLabel) {
  if (!Array.isArray(optionList)) {
    return fallbackLabel;
  }
  var idx = 0;
  for (idx = 0; idx < optionList.length; idx = idx + 1) {
    if (optionList[idx].value === value) {
      return optionList[idx].label;
    }
  }
  return fallbackLabel;
}

/*
 * 根据统计授权生成匿名资料，逐项选取参与统计的字段
 * 参数 account 为账号设置对象，tasteProfile 为口味偏好，summaryCounts 为计数对象
 * 返回用于统计上报或预览的匿名结构化对象
 */
function buildUserStatsProfilePayload(account, tasteProfile, summaryCounts) {
  var safeAccount = normalizeUserAccountState(account);
  if (!safeAccount.allowAnonymousStats) {
    return {
      enabled: false,
      regionCode: "",
      regionProvince: "",
      regionCity: ""
    };
  }
  var counts = summaryCounts || {};
  var payload = {
    enabled: true,
    regionCode: safeAccount.regionCode,
    regionProvince: safeAccount.regionProvince,
    regionCity: safeAccount.regionCity,
    regionSource: safeAccount.regionSource,
    gender: safeAccount.gender,
    ageGroup: safeAccount.ageGroup,
    householdType: safeAccount.householdType,
    cookingSkillLevel: safeAccount.cookingSkillLevel,
    dietaryGoal: safeAccount.dietaryGoal,
    defaultServings: safeAccount.defaultServings,
    dailyBudgetYuan: safeAccount.dailyBudgetYuan,
    savedCount: Number(counts.savedCount) || 0,
    customRecipeCount: Number(counts.customRecipeCount) || 0,
    cookHistoryCount: Number(counts.cookHistoryCount) || 0
  };
  if (tasteProfile) {
    payload.tasteRanges = clonePlainData(activeTasteRanges(tasteProfile));
  }
  return payload;
}

/*
 * 加载用户账号与个人配置信息
 * 返回账号配置对象
 */
function loadUserAccountState() {
  var stored = readStoredJson(STORAGE_KEYS.account);
  if (stored && typeof stored === "object" && !Array.isArray(stored)) {
    var preferences = normalizeUserAccountState(stored);
    // 旧版的昵称和签名保留为访客设置，手机号和模拟登录状态从缓存移除
    if ("phone" in stored || "isLoggedIn" in stored) {
      saveUserAccountState(preferences);
    }
    return preferences;
  }
  return clonePlainData(DEFAULT_ACCOUNT_STATE);
}

/*
 * 保存设备偏好，已登录账号的昵称与签名由服务端管理
 * 参数 account 为账号对象
 */
function saveUserAccountState(account) {
  var preferences = normalizeUserAccountState(account);
  if (extraSyncActive()) {
    // 统计授权只对这台设备生效。单独改动这个开关，避免把账号资料写进访客设置
    var original = readStoredJson(STORAGE_KEYS.account) || {};
    if (preferences.allowAnonymousStats !== normalizeUserAccountState(original).allowAnonymousStats) {
      original.allowAnonymousStats = preferences.allowAnonymousStats;
      if (!writeStoredJson(STORAGE_KEYS.account, original)) {
        return false;
      }
    }
    var existing = activeKitchen.cache.local.settings;
    var auto = true;
    if (existing) {
      auto = existing.autoTutorial;
    }
    return saveExtraPart("settings", syncedSettings(account, auto));
  }
  delete preferences.username;
  delete preferences.isLoggedIn;
  if (account.isLoggedIn) {
    var guest = readStoredJson(STORAGE_KEYS.account);
    preferences.nickname = DEFAULT_ACCOUNT_STATE.nickname;
    preferences.bio = "";
    if (guest && !guest.isLoggedIn && !guest.phone) {
      preferences.nickname = guest.nickname || DEFAULT_ACCOUNT_STATE.nickname;
      preferences.bio = guest.bio || "";
      preferences.avatarPhoto = validAvatar(guest.avatarPhoto);
    }
  }
  return writeStoredJson(STORAGE_KEYS.account, preferences);
}

/*
 * 加载用户的口味区间，旧版只在第一次读取时迁移
 * 返回口味偏好对象
 */
function loadUserTasteProfile() {
  var stored = readStoredJson(STORAGE_KEYS.profile);
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) {
    return clonePlainData(DEFAULT_USER_TASTE_PROFILE);
  }
  if (stored.schemaVersion === TASTE_PROFILE_SCHEMA_VERSION) {
    normalizeTasteChoices(stored);
  } else {
    normalizeLegacyTasteProfile(stored);
    saveUserTasteProfile(stored);
  }
  return stored;
}

/*
 * 保存口味和忌口，返回是否写入成功
 * 参数 profile 为口味对象
 */
function saveUserTasteProfile(profile) {
  profile.schemaVersion = TASTE_PROFILE_SCHEMA_VERSION;
  return saveKitchenPart("taste", STORAGE_KEYS.profile, profile);
}

/*
 * 加载用户收藏的想做菜谱编号列表
 * 返回编号数组
 */
function loadBookmarkedIds() {
  var stored = readStoredJson(STORAGE_KEYS.savedIds);
  if (Array.isArray(stored)) {
    return stored;
  }
  return [];
}

/*
 * 保存用户收藏编号列表
 * 参数 ids 为编号数组
 */
function saveBookmarkedIds(ids) {
  return saveKitchenPart("saved", STORAGE_KEYS.savedIds, ids);
}

/*
 * 加载最近下厨自评记录
 * 返回历史记录数组
 */
function loadCookHistoryRecords() {
  var stored = readStoredJson(STORAGE_KEYS.cookHistory);
  if (Array.isArray(stored)) {
    return stored;
  }
  return [];
}

/*
 * 保存最近下厨自评记录
 * 参数 records 为历史数组
 */
function saveCookHistoryRecords(records) {
  return saveKitchenPart("history", STORAGE_KEYS.cookHistory, records);
}
