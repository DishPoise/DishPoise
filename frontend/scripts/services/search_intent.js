/* 常用食材别名只用于检索，保留用户输入的菜名 */
var SEARCH_ALIASES = {
  "西红柿": "番茄", "马铃薯": "土豆",
  "西兰花": "西蓝花", "青花菜": "西蓝花", "洋芋": "土豆"
};
var recipeTextCache = new WeakMap();
var SPOKEN_DIGITS = "零一二三四五六七八九";
// 切换到下一句或出现新的肯定词时，结束上一段否定
var EXCLUDE_WORDS = /不想吃|不想要|不能吃|不吃|不要放|不要加|不要|不放|别放|去掉|不加|别加|没有|不含/g;
var NEXT_CLAUSE = /[，,。；;！!？?]|但是|不过|想吃|可以放|我有|家里有|加点|想要/;
var SHORT_FOODS = ["蒜", "姜", "葱", "蛋", "鱼", "虾", "辣椒"];
var SEARCH_FOOD_NAMES = Object.keys(INGREDIENT_NAME_TO_ID).concat(SHORT_FOODS);
SEARCH_FOOD_NAMES.sort(longerNameFirst);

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

/* 先匹配完整原料，避免把“鸡蛋”同时拆成“鸡蛋”和“蛋” */
function extractFoods(text) {
  var matches = [];
  var remaining = text;
  for (var name of SEARCH_FOOD_NAMES) {
    if (name.length === 1 && !SHORT_FOODS.includes(name)) {
      continue;
    }
    if (name && remaining.includes(name)) {
      matches.push(name);
      remaining = remaining.replaceAll(name, " ");
    }
  }
  return matches;
}

/* 例如“不要鸡蛋和番茄，想吃土豆”，逗号前两种都归入排除项 */
function splitFoodRequest(text, request) {
  var pieces = text.split(EXCLUDE_WORDS);
  var positive = pieces[0];
  for (var index = 1; index < pieces.length; index = index + 1) {
    var part = pieces[index];
    var stop = part.search(NEXT_CLAUSE);
    if (stop >= 0) {
      positive = positive + " " + part.slice(stop);
      part = part.slice(0, stop);
    }
    for (var food of extractFoods(part)) {
      if (!request.excluded.includes(food)) {
        request.excluded.push(food);
      }
    }
  }
  return positive;
}

/* 去掉时间、数量和口语前缀后仍有完整菜名时，保留做法，比如糖醋排骨 */
function requestedDish(text, recipes) {
  var name = text.replace(/^\s*(?:我想吃|我想做|想吃|想做|来一份|来点|做一道|做个|做)\s*/, "");
  name = name.replace(/[\s，、,？?。]/g, "");
  if (!name) {
    return "";
  }
  for (var recipe of recipes || []) {
    if (normalizeSearchWords(recipeBaseTitle(recipe.name)) === name) {
      return name;
    }
  }
  if (/^(回锅|糖醋|红烧|清蒸|凉拌|鱼香|宫保|麻婆|蒜蓉|油焖|干锅|水煮|干煸|家常).+/.test(name)) {
    return name;
  }
  return "";
}

/* 先处理较长食材名，避免把一个词拆成两个条件 */
function longerNameFirst(left, right) {
  return right.length - left.length;
}

/* 只转换量词前的中文数字，保留“三杯鸡”等菜名 */
function spokenNumber(text) {
  var digits = text.replaceAll("两", "二");
  if (digits.length === 1 && digits !== "十") {
    return String(SPOKEN_DIGITS.indexOf(digits));
  }
  var parts = digits.split("十");
  if (parts.length !== 2 || parts[0].length > 1 || parts[1].length > 1) {
    return text;
  }
  var tens = SPOKEN_DIGITS.indexOf(parts[0] || "一");
  var ones = SPOKEN_DIGITS.indexOf(parts[1] || "零");
  return String(tens * 10 + ones);
}

/* 提取时间、预算、口味和食材限制，单个菜名继续使用普通检索 */
function parseMealRequest(query, recipes) {
  var text = normalizeSearchWords(query.trim()).replace(/([一-鿿])\+(?=[一-鿿])/g, "$1、");
  text = text.replace(/[一二两三四五六七八九十]+(?=分钟|块|元|颗|根|只|枚|斤|克|盒|条|袋)/g, spokenNumber);
  var time = text.match(/(\d+)\s*(?:分钟|分内)/);
  var cost = text.match(/(\d+(?:\.\d+)?)\s*(?:元|块钱|块(?=\s*(?:以内|以下|左右|[，,。]|$)))/);
  var request = {
    minutes: 0, budget: 0, mild: /不吃辣|不要辣|不辣|不想吃辣|免辣/.test(text),
    noOven: /没有烤箱|不用烤箱|无烤箱/.test(text),
    quick: /快手|赶时间/.test(text), vegetarian: false, single: false,
    cuisine: "", foods: [], excluded: [], keyword: "", summary: ""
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
  var content = text.replace(/\d+\s*(分钟|分内)(以内|内)?|半小时|快手|赶时间/g, " ");
  if (cost) {
    content = content.replace(cost[0], " ").replace(/以内|以下|预算/g, "");
  }
  content = content.replace(/没有烤箱|不用烤箱|无烤箱|不吃辣(?!椒)|不要辣(?!椒)|不辣|不想吃辣(?!椒)|免辣/g, " ");
  var positive = splitFoodRequest(content, request);
  var quantity = /\d+\s*(?:块|颗|根|只|个|枚|斤|克|盒|条|袋)\s*[一-鿿]/.test(positive);
  var foods = extractFoods(positive);
  var dish = requestedDish(positive, recipes);
  var labels = [];
  if (/素菜|吃素|素的/.test(positive)) {
    request.vegetarian = true;
    labels.push("素菜");
  }
  if (/一人食|一个人吃/.test(positive)) {
    request.single = true;
    labels.push("一人食");
  }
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
  var spoken = /我有|家里有|想吃|别放|不要|不吃|不放|用什么|能做|[，、, ]/.test(text);
  var sentence = quantity || labels.length > 0 || request.excluded.length > 0 || spoken;
  if (dish) {
    request.keyword = dish;
  } else if (sentence) {
    for (var food of foods) {
      if (!request.excluded.includes(food)) {
        request.foods.push(food);
        labels.push(food);
      }
    }
    if (!foods.length && !request.excluded.length && !request.cuisine && !request.vegetarian && !request.single) {
      request.keyword = positive.replace(/[，、,。]/g, " ").replace(/^\s*(我想吃|想吃|想做|来点|做个|做)/, "").trim();
    }
  } else {
    request.keyword = text;
  }
  for (var excluded of request.excluded) {
    labels.push("不要" + excluded);
  }
  if (dish && labels.length) {
    labels.push(dish);
  }
  request.summary = labels.join(" · ");
  return request;
}

/* 素菜分类里也有用肉末或荤汤提味的做法，按实际配料再核对一次 */
function containsMeat(recipe) {
  for (var item of recipe.ingredients) {
    if (/肉|鸡汤|鸡粉|鸡精|鸭|牛骨|猪|虾|鱼|蚝油|干贝|腊肠|火腿|培根/.test(item.name)) {
      return true;
    }
  }
  return false;
}

/* 硬条件先在本机验证，缺失耗时或估价的数据不算符合上限 */
function matchesMealRequest(entry, request) {
  var recipe = entry.recipe;
  if (request.keyword && !getRecipeSearchText(recipe).includes(request.keyword)) {
    return false;
  }
  if (request.vegetarian && (recipe.category !== "素菜" || containsMeat(recipe))) {
    return false;
  }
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
    var banned = request.excluded[excluded];
    if (text.includes(banned) || ingredientExcluded(recipe, banned)) {
      return false;
    }
  }
  return true;
}

/* “不放蒜”和“不要番茄”沿用忌口规则，能一起排除蒜末和番茄酱 */
function ingredientExcluded(recipe, name) {
  var id = kitchenIngredientId(name);
  if (name === "鱼") {
    id = "sea_bass";
  }
  if (name === "辣椒") {
    id = "green_pepper";
  }
  if (name === "虾") {
    id = "shrimp";
  }
  return hasAvoidedIngredient(recipe, [id]);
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
