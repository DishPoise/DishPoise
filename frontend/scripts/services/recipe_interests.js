/* 做过不一定喜欢。未评价时只给相似菜少量加分，明确好评的权重更高 */
var INTEREST_RULES = {
  ratedFood: 8,
  ratedMethod: 6,
  cookedFood: 4,
  cookedMethod: 3,
  // 同一道菜只取最近一次，限制参与排序的菜品数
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
  var name = recipeBaseTitle(dish.name);
  for (var technique of INTEREST_RULES.techniques) {
    if (name.includes(technique.word)) {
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

/* 只取每道菜最近一次允许学习的记录，修改或删除心得后直接按现有记录计算 */
function collectInterests(profile, recipes, history) {
  if (!followsInterests(profile)) {
    return null;
  }
  var latest = new Map();
  for (var record of history) {
    if (latest.size >= INTEREST_RULES.historyLimit) {
      break;
    }
    if (!record.skipLearning && !latest.has(record.recipeId)) {
      latest.set(record.recipeId, record);
    }
  }
  var foods = new Map();
  var methods = new Map();
  for (var dish of recipes) {
    var meal = latest.get(dish.id);
    if (!meal || (meal.stars && meal.stars < FEEDBACK_RULES.highStars)) {
      continue;
    }
    var foodBonus = INTEREST_RULES.cookedFood;
    var methodBonus = INTEREST_RULES.cookedMethod;
    if (meal.stars >= FEEDBACK_RULES.highStars) {
      foodBonus = INTEREST_RULES.ratedFood;
      methodBonus = INTEREST_RULES.ratedMethod;
    }
    for (var key of mainFoodKeys(dish)) {
      foods.set(key, Math.max(foods.get(key) || 0, foodBonus));
    }
    var method = mainTechnique(dish);
    if (method) {
      methods.set(method, Math.max(methods.get(method) || 0, methodBonus));
    }
  }
  if (!foods.size && !methods.size) {
    return null;
  }
  return { foods: foods, methods: methods };
}

/* 主料和做法各取一次最高分，反复做同一道菜不会让同类占满首页 */
function interestBonus(dish, interests) {
  if (!interests) {
    return 0;
  }
  var food = 0;
  for (var key of mainFoodKeys(dish)) {
    food = Math.max(food, interests.foods.get(key) || 0);
  }
  var method = interests.methods.get(mainTechnique(dish)) || 0;
  return food + method;
}
