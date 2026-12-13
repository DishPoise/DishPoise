/* 把模型返回的两人份文字步骤转换成应用使用的备料表、分次克重和计时 */
var CREATION_AMOUNT = /【\s*([^【】\d]+?)\s*(\d+(?:\.\d+)?)\s*(克|g|个|枚|毫升|ml)\s*】/gi;
var CREATION_NAMES = { "盐": "食盐", "糖": "白糖", "油": "食用油", "水": "清水", "蒜": "大蒜", "姜": "生姜", "鸡蛋液": "鸡蛋", "蛋液": "鸡蛋", "热水": "清水", "温水": "清水" };
var CREATION_EGG_GRAMS = 50;
var MIN_EGG_GRAMS = 10;
var CREATION_TEXT_LIMIT = 400;
var CREATION_DISH_LIMIT = 42;
var CREATION_AVOID = [
  { id: "shrimp", pattern: /虾/ },
  { id: "sea_bass", pattern: /鱼/ },
  { id: "green_pepper", pattern: /青椒|辣椒|小米椒|剁椒|泡椒|辣酱|红椒|豆瓣酱/ },
  { id: "garlic", pattern: /蒜/ },
  { id: "pork_loin", pattern: /猪|五花肉|肉末|培根|腊肉|火腿/ },
  { id: "tomato", pattern: /番茄|西红柿/ }
];

/* 限制原料栏为名称，分量、口味和其他要求另写在备注 */
function validCreationName(name) {
  return typeof name === "string" && name.length <= CREATION_RULES.maxName && /^[一-鿿A-Za-z·]+$/.test(name);
}

/* 用同一套忌口规则检查手写食材、库存候选和生成结果 */
function creationAvoided(name, avoid) {
  if (!validCreationName(name)) {
    return true;
  }
  var food = creationFood(name);
  if (hasAvoidedIngredient({ ingredients: [food] }, avoid)) {
    return true;
  }
  for (var rule of CREATION_AVOID) {
    if (avoid.includes(rule.id) && rule.pattern.test(name)) {
      return true;
    }
  }
  return false;
}

/* 比较常用别名，选过西红柿后不再重复添加番茄 */
function selectedCreationName(names, value) {
  for (var name of names) {
    if (normalizeSearchWords(name) === normalizeSearchWords(value)) {
      return name;
    }
  }
  return "";
}

/* 模型只提供文字，链接、脚本和超长内容都不能进入草稿 */
function creationText(value, limit) {
  if (typeof value !== "string" || !value.trim() || value.length > limit || /[<>]|https?:\/\//i.test(value)) {
    throw new Error("菜谱格式不完整，请换个说法再试");
  }
  return value.trim();
}

/* 统一常见食材简称，匹配时优先使用应用内已有的食材编号 */
function creationFood(name) {
  var label = creationText(name, CREATION_RULES.maxName);
  if (Object.prototype.hasOwnProperty.call(CREATION_NAMES, label)) {
    label = CREATION_NAMES[label];
  }
  if (!validCreationName(label)) {
    throw new Error("菜谱中有无法识别的食材名称，请重新生成");
  }
  var id = kitchenIngredientId(label);
  return { id: id, name: label, avoidGroup: getIngredientAvoidGroup({ id: id, name: label }) };
}

/* 名称相同时优先采用原名，青虾仁和虾仁等同义写法用编号比较 */
function requestedIngredient(food, selected) {
  for (var item of selected) {
    if (food.id === item.id || food.name === item.name) {
      return true;
    }
  }
  return false;
}

/* 一个鸡蛋按去壳约五十克换算，不能猜测其他食材的单个重量 */
function creationGrams(food, number, unit) {
  var grams = Number(number);
  if ((unit === "毫升" || unit.toLowerCase() === "ml") && food.name !== "清水") {
    throw new Error("液体调料未标克数，请重新生成");
  }
  if (unit === "个" || unit === "枚") {
    if (food.id !== "egg") {
      throw new Error("有食材没有标出克数，请重新生成");
    }
    grams = grams * CREATION_EGG_GRAMS;
  }
  if (food.id === "egg" && grams < MIN_EGG_GRAMS) {
    throw new Error("鸡蛋用量过小，请重新生成");
  }
  if (!Number.isFinite(grams) || grams < 0.1 || grams > CREATION_RULES.maxGrams) {
    throw new Error("有食材用量超出两人份范围，请重新生成");
  }
  return Math.round(grams * 100) / 100;
}

/* 从动作里的时长提取第一个计时点，避免倒计时和正文各说一个时间 */
function creationTimer(text) {
  var match = text.match(/(\d+(?:\.\d+)?)\s*(分钟|小时|秒)/);
  if (!match) {
    return 0;
  }
  var seconds = Number(match[1]);
  if (match[2] === "分钟") {
    seconds = seconds * 60;
  } else if (match[2] === "小时") {
    seconds = seconds * 3600;
  }
  if (seconds > CREATION_RULES.maxSeconds) {
    throw new Error("单步等待时间太长，请调整要求");
  }
  return Math.round(seconds);
}

/* 主料在切配后重新下锅不重复计重，分次投入的调味品分别计入每一步 */
function readCreationStep(raw, dish, selected) {
  if (!raw || typeof raw !== "object") {
    throw new Error("缺少步骤内容，请重新生成");
  }
  var title = creationText(raw.title, CREATION_RULES.maxName);
  var heat = creationText(raw.heat, CREATION_RULES.maxName);
  var text = creationText(raw.action, CREATION_TEXT_LIMIT);
  var step = { title: title, heat: heat, addGrams: {}, timerSeconds: creationTimer(text) };

  /* 替换标记时同步更新食材清单，展示和人数换算使用同一份数字 */
  function addFood(match, name, number, unit) {
    var food = creationFood(name);
    var grams = creationGrams(food, number, unit);
    var main = requestedIngredient(food, selected);
    var existing = findRecipeInList(dish.ingredients, food.id);
    if (existing) {
      if (main) {
        return existing.name;
      }
      food.name = existing.name;
    }
    if (step.addGrams[food.id]) {
      throw new Error("同一步有重复调味，请重新生成");
    }
    return studioIngredient(dish, step, food.name, grams, main, food);
  }

  step.action = text.replace(CREATION_AMOUNT, addFood);
  if (/[【】]/.test(step.action)) {
    throw new Error("有用量无法换算，请重新生成");
  }
  return step;
}

/* 检查调料总量与忌口，同时检查未标克数的操作描述 */
function checkCreationFoods(dish, selected, avoid) {
  if (dish.ingredients.length > CREATION_RULES.maxItems || hasAvoidedIngredient(dish, avoid)) {
    throw new Error("配方过于复杂或含有忌口，请调整要求");
  }
  for (var requested of selected) {
    if (!requestedIngredient(requested, dish.ingredients)) {
      throw new Error("这份做法漏了" + requested.name + "，请重新生成");
    }
  }
  var salt = findRecipeInList(dish.ingredients, "salt");
  if (salt && salt.grams > CREATION_RULES.maxSalt) {
    throw new Error("这份配方的盐量偏大，请重新生成");
  }
  if (dish.flavorTags.includes("不辣")) {
    for (var food of dish.ingredients) {
      if (/辣椒|小米椒|剁椒|泡椒|辣酱|红油/.test(food.name)) {
        throw new Error("调料不符合不辣要求，请重新生成");
      }
    }
  }
  var instructions = dish.name;
  for (var step of dish.steps) {
    instructions = instructions + " " + step.title + " " + step.action;
  }
  for (var rule of CREATION_AVOID) {
    if (avoid.includes(rule.id) && rule.pattern.test(instructions)) {
      throw new Error("做法提到了忌口食材，请换一种做法");
    }
  }
}

/* 生成内容可能只写到变色，在最后一个加热步骤补充熟度检查 */
function appendCookingCheck(dish) {
  var names = [];
  for (var item of dish.ingredients) {
    names.push(item.name);
  }
  var ingredients = names.join(" ");
  var checks = [];
  if (/鸡肉|鸡腿|鸡翅|鸡胸|鸡丁|鸭肉|鸭腿|鸭翅/.test(ingredients)) {
    checks.push("禽肉最厚处达到 74℃");
  }
  if (/肉末|肉馅|肉糜|绞肉/.test(ingredients)) {
    checks.push("肉馅中心达到 71℃");
  }
  if (ingredients.includes("鸡蛋")) {
    checks.push("蛋液完全凝固");
  }
  if (ingredients.includes("虾")) {
    checks.push("虾肉中心变白且不透明");
  }
  if (!checks.length) {
    return;
  }
  for (var index = dish.steps.length - 1; index >= 0; index = index - 1) {
    var step = dish.steps[index];
    if (/火|蒸|煮|烤|煎|炒/.test(step.heat) && !step.heat.includes("关火")) {
      step.action = step.action + " 出锅前确认" + checks.join("、") + "，未熟继续加热。";
      return;
    }
  }
  throw new Error("没有找到明确的加热步骤，请重新生成");
}

/* 通过核对后才允许预览，用户确认保存时由私房菜编辑器分配新编号 */
function buildCreationDraft(raw, selection, avoid) {
  if (raw && raw.error) {
    throw new Error("这组食材暂时无法搭配，请调整要求");
  }
  if (!raw || !Array.isArray(raw.steps) || raw.steps.length < 3 || raw.steps.length > CREATION_RULES.maxSteps) {
    throw new Error("没能形成完整做法，请调整食材或要求");
  }
  var minutes = Number(raw.minutes);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > CREATION_RULES.maxMinutes) {
    throw new Error("总时长不合适，请重新生成");
  }
  var selected = [];
  for (var name of selection.ingredients) {
    selected.push(creationFood(name));
  }
  var tags = ["自创"];
  if (selection.cuisine) {
    tags.push(selection.cuisine);
  }
  tags = tags.concat(selection.flavors);
  var dish = {
    id: "", name: creationText(raw.name, CREATION_DISH_LIMIT), baseServings: 2,
    cookMinutes: minutes, difficulty: 2, difficultyLabel: "适中", flavorTags: tags,
    ingredients: [], steps: [], tasteVector: inferTasteVectorFromTags(tags)
  };
  var seconds = 0;
  for (var source of raw.steps) {
    var step = readCreationStep(source, dish, selected);
    seconds = seconds + step.timerSeconds;
    dish.steps.push(step);
  }
  checkCreationFoods(dish, selected, avoid);
  if (seconds > CREATION_RULES.maxMinutes * 60) {
    throw new Error("步骤总时间过长，请调整要求");
  }
  dish.cookMinutes = Math.max(minutes, Math.ceil(seconds / 60));
  appendCookingCheck(dish);
  dish.ingredients.sort(mainFoodFirst);
  return dish;
}
