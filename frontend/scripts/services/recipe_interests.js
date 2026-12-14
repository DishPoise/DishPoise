/* 主动选择比一次下厨更有分量。同类菜只取最高分，反复做一道菜不会让同类占满首页 */
var INTEREST_RULES = {
  likedDish: 14,
  favoriteMethod: 10,
  sameFood: 8,
  sameMethod: 6,
  cookedFood: 4,
  cookedMethod: 3,
  maxBonus: 24,
  historyLimit: 30,
  // 菜名没写做法时才查动作，切配、调味和装盘不代表烹饪技法
  techniques: [
    { word: "蒸", clip: "steam" }, { word: "炒", clip: "stir" },
    { word: "煎", clip: "sear" }, { word: "烤", clip: "oven" },
    { word: "炸", clip: "fry" }, { word: "炖", clip: "simmer" },
    { word: "焖", clip: "" }, { word: "拌", clip: "" },
    { word: "煮", clip: "boil" }
  ]
};

/* 旧厨房没有学习开关，沿用原来的个性化设置 */
function followsInterests(profile) {
  return profile.personalized !== false && profile.learnFromMeals !== false;
}

/* 只用主料找相似菜，避免因为两道菜都放了盐就把它们归成一类 */
function mainFoodKeys(dish) {
  var keys = [];
  for (var item of dish.ingredients || []) {
    if (item.isMain && item.name && !STAPLE_IDS.includes(item.id)) {
      keys.push(pantryKey(item));
    }
  }
  if (!keys.length && dish.ingredients && dish.ingredients.length) {
    var first = dish.ingredients[0];
    if (first.name && !STAPLE_IDS.includes(first.id)) {
      keys.push(pantryKey(first));
    }
  }
  return keys;
}

/* 优先使用菜名中写明的做法，例如先焯水再炒的菜仍属于炒菜 */
function mainTechnique(dish) {
  for (var technique of INTEREST_RULES.techniques) {
    if (dish.name.includes(technique.word)) {
      return technique.word;
    }
  }
  for (var step of dish.steps || []) {
    if (!Array.isArray(step.clips)) {
      continue;
    }
    for (var method of INTEREST_RULES.techniques) {
      if (method.clip && step.clips.includes(method.clip)) {
        return method.word;
      }
    }
  }
  return "";
}

/* 将手动标记和完成的私房菜分开统计，没打星也能留下做过的信号 */
function collectInterests(profile, recipes, history) {
  if (!followsInterests(profile)) {
    return null;
  }
  var liked = new Set(profile.likedDishIds || []);
  var enjoyed = new Set(profile.enjoyedCookingIds || []);
  var cooked = new Set();
  var seen = new Set();
  for (var record of history) {
    if (seen.size >= INTEREST_RULES.historyLimit) {
      break;
    }
    if (!record.learnCustom || seen.has(record.recipeId)) {
      continue;
    }
    seen.add(record.recipeId);
    // 只采纳最近一次体验，低星菜不因完成过就获得正向加分
    if (!record.stars || record.stars >= 4) {
      cooked.add(record.recipeId);
    }
  }
  if (!liked.size && !enjoyed.size && !cooked.size) {
    return null;
  }
  var foodPoints = new Map();
  var methodPoints = new Map();
  for (var dish of recipes) {
    var completed = cooked.has(dish.id) && dish.isCustom;
    if (completed || liked.has(dish.id)) {
      var foodBonus = INTEREST_RULES.cookedFood;
      if (liked.has(dish.id)) {
        foodBonus = INTEREST_RULES.sameFood;
      }
      for (var key of mainFoodKeys(dish)) {
        foodPoints.set(key, Math.max(foodPoints.get(key) || 0, foodBonus));
      }
    }
    if (completed || enjoyed.has(dish.id)) {
      var methodBonus = INTEREST_RULES.cookedMethod;
      if (enjoyed.has(dish.id)) {
        methodBonus = INTEREST_RULES.sameMethod;
      }
      var method = mainTechnique(dish);
      if (method) {
        methodPoints.set(method, Math.max(methodPoints.get(method) || 0, methodBonus));
      }
    }
  }
  return { liked: liked, enjoyed: enjoyed, foods: foodPoints, methods: methodPoints };
}

/* 同一道菜的主料再多也只计一次，留出预算、口味和熟练度的影响空间 */
function interestBonus(dish, interests) {
  if (!interests) {
    return 0;
  }
  var food = 0;
  if (interests.liked.has(dish.id)) {
    food = INTEREST_RULES.likedDish;
  } else if (interests.foods.size) {
    for (var key of mainFoodKeys(dish)) {
      food = Math.max(food, interests.foods.get(key) || 0);
    }
  }
  var method = 0;
  if (interests.enjoyed.has(dish.id)) {
    method = INTEREST_RULES.favoriteMethod;
  } else if (interests.methods.size) {
    method = interests.methods.get(mainTechnique(dish)) || 0;
  }
  return Math.min(INTEREST_RULES.maxBonus, food + method);
}
