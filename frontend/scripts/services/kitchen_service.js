/* 统一库存、菜单和购物清单中的用量，缺少克重时保留原文 */
var KITCHEN_KEYS = {
  stock: "recipe_stock_v1",
  plan: "recipe_plan_v1",
  checks: "recipe_checks_v1",
  prices: "recipe_prices_v1",
  notes: "recipe_personal_notes_v1",
  timers: "recipe_timers_v1"
};

var unknownFoodNames = new Map();
// 菜单覆盖的天数，以及重复主料和缺少用时各扣多少分
var WEEK_LENGTH = 7;
var MENU_REPEAT_PENALTY = 13;
var MENU_MISSING_TIME_PENALTY = 9;
var DAY_NAMES = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
// 盐、油等常备调料不用于判断主料重复或冰箱匹配
var STAPLE_IDS = ["salt", "cooking_oil", "sugar", "soy_sauce", "vinegar", "water", "starch", "msg", "cooking_wine"];

/* 按手机本地日期生成接下来七天的菜单标签 */
function buildMealDays() {
  var days = [];
  var day = new Date();
  for (var index = 0; index < WEEK_LENGTH; index = index + 1) {
    var month = day.getMonth() + 1;
    var date = day.getDate();
    var label = DAY_NAMES[day.getDay()];
    if (index === 0) {
      label = "今天";
    }
    var key = day.getFullYear() + "-" + month + "-" + date;
    days.push({ key: key, label: label, date: month + "/" + date });
    day.setDate(date + 1);
  }
  return days;
}

/* 用户输入与菜谱使用相同的食材编号，未收录的名称也可以单独保存 */
function kitchenIngredientId(name) {
  var clean = name.trim();
  if (unknownFoodNames.has(clean)) {
    return unknownFoodNames.get(clean);
  }
  var knownId = resolveIngredientIdByName(clean, 0);
  if (knownId === "custom_ing_0") {
    knownId = "name_" + clean;
  }
  unknownFoodNames.set(clean, knownId);
  return knownId;
}

/* 来源中的未知编号只在原菜谱内部有效，跨菜谱时使用名称 */
function pantryKey(item) {
  if (!item.id || item.id.startsWith("custom_ing_") || item.id.startsWith("ing_")) {
    return kitchenIngredientId(item.name);
  }
  return item.id;
}

/* 将库存按编号整理，避免为每道菜都重新遍历冰箱 */
function indexStock(stock) {
  var byId = Object.create(null);
  for (var index = 0; index < stock.length; index = index + 1) {
    var item = stock[index];
    byId[item.id] = item.grams;
  }
  return byId;
}

/* 汇总一份菜谱里重复出现的食材，按原菜谱的基准人数换算 */
function addRecipeNeeds(totals, recipe, servings) {
  for (var index = 0; index < recipe.ingredients.length; index = index + 1) {
    var item = recipe.ingredients[index];
    var key = pantryKey(item);
    if (key === "water") {
      continue;
    }
    if (!totals[key]) {
      totals[key] = { id: key, name: item.name, grams: 0, notes: [] };
    }
    var row = totals[key];
    if (Number(item.grams) > 0) {
      var grams = scaleIngredientGrams(item.grams, recipe.baseServings, servings);
      row.grams = row.grams + grams;
    } else {
      var amount = item.amountText || "用量待确认";
      row.notes.push(recipe.name + " · " + amount);
    }
  }
}

/* 先合并全部菜谱再扣一次库存，未量化的食材单独提示核对 */
function buildShoppingList(meals, stock) {
  var totals = Object.create(null);
  for (var index = 0; index < meals.length; index = index + 1) {
    var meal = meals[index];
    if (meal.recipe) {
      addRecipeNeeds(totals, meal.recipe, meal.servings);
    }
  }
  var result = [];
  var ids = Object.keys(totals);
  for (var position = 0; position < ids.length; position = position + 1) {
    var row = totals[ids[position]];
    var available = stock[row.id] || 0;
    var missing = Math.ceil(row.grams - available);
    if (missing <= 0 && row.notes.length === 0) {
      continue;
    }
    row.missing = Math.max(0, missing);
    row.available = available;
    row.checkKey = row.id + "/" + row.missing + "/" + row.notes.join("|");
    result.push(row);
  }
  return result;
}

/* 统计已有的非常备食材种类，数量不足时在购物清单中另算差额 */
function stockMatch(recipe, stock) {
  var seen = Object.create(null);
  var found = 0;
  var total = 0;
  for (var index = 0; index < recipe.ingredients.length; index = index + 1) {
    var key = pantryKey(recipe.ingredients[index]);
    if (seen[key] || STAPLE_IDS.indexOf(key) >= 0) {
      continue;
    }
    seen[key] = true;
    total = total + 1;
    if (stock[key] > 0) {
      found = found + 1;
    }
  }
  return { found: found, total: total };
}

/* 尽量每天换一种主料，原始食材表中缺少主料标记时取第一项 */
function mainFoodKey(recipe) {
  for (var index = 0; index < recipe.ingredients.length; index = index + 1) {
    var ingredient = recipe.ingredients[index];
    if (ingredient.isMain && !STAPLE_IDS.includes(ingredient.id)) {
      return pantryKey(ingredient);
    }
  }
  if (recipe.ingredients.length) {
    return pantryKey(recipe.ingredients[0]);
  }
  return recipe.name;
}

/* 根据当天预算和已安排的主料，从可跟做的家常菜中选一道 */
function chooseDinner(entries, names, mainFoods, budget) {
  var best = null;
  var bestScore = -Infinity;
  for (var index = 0; index < entries.length; index = index + 1) {
    var entry = entries[index];
    var recipe = entry.recipe;
    if (names.has(recipe.name) || !canRecommendRecipe(recipe)) {
      continue;
    }
    if (entry.hasPriceEstimate && entry.estimatedYuan > budget) {
      continue;
    }
    if (/甜点|饮品|调味|酱料|早餐/.test(recipe.category) || /辅食|宝宝|婴儿/.test(recipe.name)) {
      continue;
    }
    var key = mainFoodKey(recipe);
    var repeats = mainFoods[key] || 0;
    var score = entry.totalScore - repeats * MENU_REPEAT_PENALTY;
    if (!recipe.cookMinutes) {
      score = score - MENU_MISSING_TIME_PENALTY;
    }
    if (score > bestScore) {
      bestScore = score;
      best = recipe;
    }
  }
  return best;
}

/* 只补齐本周空白日期，不改动已选菜品 */
function suggestWeek(entries, days, meals, servings, budget) {
  var names = new Set();
  var occupied = new Set();
  var mainFoods = Object.create(null);
  var additions = [];
  for (var index = 0; index < meals.length; index = index + 1) {
    var meal = meals[index];
    names.add(meal.name);
    occupied.add(meal.date);
    if (meal.recipe) {
      var key = mainFoodKey(meal.recipe);
      mainFoods[key] = (mainFoods[key] || 0) + 1;
    }
  }
  for (var dayIndex = 0; dayIndex < days.length; dayIndex = dayIndex + 1) {
    var dayKey = days[dayIndex].key;
    if (occupied.has(dayKey)) {
      continue;
    }
    var dish = chooseDinner(entries, names, mainFoods, budget);
    if (!dish) {
      break;
    }
    names.add(dish.name);
    var food = mainFoodKey(dish);
    mainFoods[food] = (mainFoods[food] || 0) + 1;
    additions.push({ date: dayKey, recipeId: dish.id, name: dish.name, servings: servings });
  }
  return additions;
}

/* 按每道菜的总时长倒推开做时间，未知时长的菜只列出备料提示 */
function buildParallelSchedule(meals, dinnerTime) {
  var clock = dinnerTime.split(":");
  var finish = Number(clock[0]) * 60 + Number(clock[1]);
  var tasks = [];
  for (var index = 0; index < meals.length; index = index + 1) {
    var meal = meals[index];
    var label = "用时待确认";
    var minutes = Number(meal.recipe.cookMinutes);
    if (minutes > 0 && Number.isFinite(finish)) {
      var start = finish - minutes;
      var prefix = "";
      if (start < 0) {
        prefix = "前一天 ";
        start = start + 1440;
      }
      var hours = Math.floor(start / 60);
      label = prefix + String(hours).padStart(2, "0") + ":" + String(start % 60).padStart(2, "0");
    }
    tasks.push({ meal: meal, label: label, minutes: minutes });
  }
  tasks.sort(compareCookingTime);
  return tasks;
}

/* 用时长的菜先做 */
function compareCookingTime(first, second) {
  return second.minutes - first.minutes;
}
