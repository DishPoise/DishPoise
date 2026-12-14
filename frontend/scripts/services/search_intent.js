/* 常用食材别名只用于检索，保留用户输入的菜名 */
var SEARCH_ALIASES = {
  "西红柿": "番茄", "马铃薯": "土豆",
  "西兰花": "西蓝花", "青花菜": "西蓝花", "洋芋": "土豆"
};
var recipeTextCache = new WeakMap();

/* 统一检索词中的常见别名 */
function normalizeSearchWords(text) {
  var words = text.toLowerCase();
  var names = Object.keys(SEARCH_ALIASES);
  for (var index = 0; index < names.length; index = index + 1) {
    var name = names[index];
    if (words.includes(name)) {
      words = words.replaceAll(name, SEARCH_ALIASES[name]);
    }
  }
  return words;
}

/* 仅缓存只读公开库的检索文字，个人菜谱编辑后需要即时更新 */
function getRecipeSearchText(recipe) {
  if (recipeTextCache.has(recipe)) {
    return recipeTextCache.get(recipe);
  }
  var words = [recipe.name, recipe.category, recipe.sourceName, recipeCuisine(recipe), recipeSauce(recipe)];
  words = words.concat(recipe.flavorTags || [], recipe.aliases || []);
  for (var index = 0; index < recipe.ingredients.length; index = index + 1) {
    var food = recipe.ingredients[index];
    words.push(food.name);
  }
  var result = normalizeSearchWords(words.join(" "));
  if (recipe.sourceType && !recipe.isCustom) {
    recipeTextCache.set(recipe, result);
  }
  return result;
}

/* 从句子里找出独立食材，优先识别较长的名字，例如鸡胸肉 */
function extractFoods(text) {
  var matches = [];
  var names = Object.keys(INGREDIENT_NAME_TO_ID);
  for (var index = 0; index < names.length; index = index + 1) {
    var name = names[index];
    if (name.length > 1 && text.includes(name)) {
      matches.push(name);
    }
  }
  matches.sort(longerNameFirst);
  var result = [];
  var remaining = text;
  for (var position = 0; position < matches.length; position = position + 1) {
    var food = matches[position];
    if (remaining.includes(food)) {
      result.push(food);
      remaining = remaining.replaceAll(food, "");
    }
  }
  return result;
}

/* 先处理较长食材名，避免把一个词拆成两个条件 */
function longerNameFirst(left, right) {
  return right.length - left.length;
}

/* 提取时间、预算、口味和食材限制，单个菜名继续使用普通检索 */
function parseMealRequest(query) {
  var text = normalizeSearchWords(query.trim());
  var time = text.match(/(\d+)\s*(?:分钟|分内)/);
  var cost = text.match(/(\d+(?:\.\d+)?)\s*(?:元|块)/);
  var request = {
    minutes: 0, budget: 0, mild: /不吃辣|不要辣|不辣|不想吃辣|免辣/.test(text),
    noOven: /没有烤箱|不用烤箱|无烤箱/.test(text),
    quick: /快手|赶时间/.test(text), cuisine: "", foods: [], excluded: [], keyword: "", summary: ""
  };
  if (time) {
    request.minutes = Number(time[1]);
  } else if (text.includes("半小时")) {
    request.minutes = 30;
  } else if (request.quick) {
    request.minutes = FAST_RECIPE_MINUTES;
  }
  if (cost) {
    request.budget = Number(cost[1]);
  }
  var foods = extractFoods(text);
  var labels = [];
  for (var cuisine of RECIPE_CUISINES) {
    if (cuisine !== "家常" && text.includes(cuisine) && (foods.length || time || cost || text === cuisine)) {
      request.cuisine = cuisine;
      labels.push(cuisine);
      break;
    }
  }
  if (request.minutes) {
    labels.push(request.minutes + " 分钟内");
  }
  if (request.budget) {
    labels.push("估价 ≤ " + request.budget + " 元");
  }
  if (request.mild) {
    labels.push("不辣");
  }
  if (request.noOven) {
    labels.push("不用烤箱");
  }
  var sentence = labels.length > 0 || /我有|家里有|想吃|不要|不吃|不放|用什么|能做|[，、, ]/.test(text);
  if (!sentence) {
    request.keyword = text;
    return request;
  }
  for (var index = 0; index < foods.length; index = index + 1) {
    var food = foods[index];
    var before = text.slice(0, text.indexOf(food));
    if (/(不吃|不要|不放|去掉|不想吃)$/.test(before)) {
      request.excluded.push(food);
      labels.push("不要" + food);
    } else {
      request.foods.push(food);
      labels.push(food);
    }
  }
  if (labels.length === 0) {
    request.keyword = text;
  }
  request.summary = labels.join(" · ");
  return request;
}

/* 硬条件先在本机验证，缺失耗时或估价的数据不算符合上限 */
function matchesMealRequest(entry, request) {
  var recipe = entry.recipe;
  if (request.cuisine && recipeCuisine(recipe) !== request.cuisine) {
    return false;
  }
  if (request.minutes && (!recipe.cookMinutes || recipe.cookMinutes > request.minutes)) {
    return false;
  }
  if (request.budget && (!entry.hasPriceEstimate || entry.estimatedYuan > request.budget)) {
    return false;
  }
  if (request.noOven && (recipe.category === "烤箱" || String(recipe.tools).includes("烤箱"))) {
    return false;
  }
  var text = getRecipeSearchText(recipe);
  if (request.mild && (recipe.tasteVector.spicy > 30 || /辣椒|香辣|麻辣|小米辣|剁椒|泡红椒|小米椒/.test(text))) {
    return false;
  }
  for (var index = 0; index < request.foods.length; index = index + 1) {
    if (!text.includes(request.foods[index])) {
      return false;
    }
  }
  for (var excluded = 0; excluded < request.excluded.length; excluded = excluded + 1) {
    if (text.includes(request.excluded[excluded])) {
      return false;
    }
  }
  return true;
}

/* 只发送有限的候选摘要，由已有的 DeepSeek 接口返回一个编号 */
function buildMealRequest(query, entries) {
  var candidates = [];
  var limits = SEARCH_RULES.meal;
  var count = Math.min(limits.candidates, entries.length);
  for (var index = 0; index < count; index = index + 1) {
    var entry = entries[index];
    var recipe = entry.recipe;
    var names = [];
    var foodCount = Math.min(limits.ingredients, recipe.ingredients.length);
    for (var row = 0; row < foodCount; row = row + 1) {
      names.push(recipe.ingredients[row].name.slice(0, limits.ingredientChars));
    }
    candidates.push({
      id: recipe.id, name: recipe.name.slice(0, limits.titleChars), ingredients: names,
      flavors: recipe.flavorTags || [], minutes: recipe.cookMinutes, cost: entry.estimatedYuan
    });
  }
  return { custom_name: query, custom_materials: [], candidates: candidates, mode: "meal" };
}
