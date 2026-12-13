/* 把模型返回的两人份文字步骤转换成应用使用的备料表、分次克重和计时 */
var CREATION_AMOUNT = /【\s*([^【】\d]+?)\s*(\d+(?:\.\d+)?)\s*(克|g|个|枚|毫升|ml)\s*】/gi;
// 同一种调料可能有几个写法，统一名称后才能把各步骤的用量加在一起
var CREATION_NAMES = {
  "盐": "食盐", "糖": "白糖", "油": "食用油", "水": "清水",
  "蒜": "大蒜", "姜": "生姜", "鸡蛋液": "鸡蛋", "蛋液": "鸡蛋",
  "热水": "清水", "温水": "清水"
};
// 鸡蛋按去壳后的克重估算，低于最小值时提醒检查是否把枚数写成了克数
var CREATION_EGG_GRAMS = 50;
var MIN_EGG_GRAMS = 10;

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
  if (typeof id !== "string" || !id) {
    throw new Error("食材编号无效");
  }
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
  if (!Number.isFinite(grams) || grams < CREATION_RULES.minGrams || grams > CREATION_RULES.maxGrams) {
    throw new Error("有食材用量超出两人份范围，请重新生成");
  }
  return Math.round(grams * 100) / 100;
}

/* 主料在切配后重新下锅不重复计重，分次投入的调味品分别计入每一步 */
function readCreationStep(raw, dish, selected) {
  if (!raw || typeof raw !== "object") {
    throw new Error("缺少步骤内容，请重新生成");
  }
  var title = creationText(raw.title, CREATION_RULES.maxName);
  var heat = creationText(raw.heat, CREATION_RULES.maxName);
  var text = creationText(raw.action, CREATION_RULES.maxAction);
  if (!CREATION_RULES.heats.includes(heat)) {
    throw new Error("火候无法识别");
  }
  var remaining = text.replace(CREATION_AMOUNT, "");
  if (TUTORIAL_OTHER_AMOUNT.test(remaining) || /[【】]/.test(remaining)) {
    throw new Error("用量未按要求标注");
  }
  // 在去掉用量标记前检查，避免前一步的盐量掩盖后一步漏标的盐
  var missing = text.match(TUTORIAL_UNMEASURED);
  if (missing) {
    throw new Error(missing[1] + "缺少本次用量，请重新生成");
  }
  var seconds = tutorialTimer(raw.timerSeconds, text);
  var step = { title: title, heat: heat, addGrams: {}, timerSeconds: seconds };

  /* 替换标记时同步更新食材清单，展示和人数换算使用同一份数字 */
  function addFood(match, name, number, unit) {
    var food = creationFood(name);
    var grams = creationGrams(food, number, unit);
    var main = requestedIngredient(food, selected);
    var existing = findRecipeInList(dish.ingredients, food.id);
    if (existing) {
      if (main) {
        if (existing.grams !== grams) {
          throw new Error(food.name + "重复出现且克数不一致");
        }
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
  checkAdditionalFoods(dish, selected);
  var instructions = dish.name;
  for (var step of dish.steps) {
    instructions = instructions + " " + step.title + " " + step.action;
  }
  if (mentionsAvoided(instructions, avoid)) {
    throw new Error("做法提到了忌口食材，请换一种做法");
  }
  if (INVALID_FOOD.test(instructions) || (dish.flavorTags.includes("不辣") && HOT_FLAVOR.test(instructions))) {
    throw new Error("做法含有不合适的配料，请重新生成");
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

/*
 * raw 是模型返回的做法，selection 是用户选的原料和口味，avoid 是当前忌口编号
 * 先把每步用量汇总成备料表，再与用户的选料核对，避免表里有食材却找不到下锅步骤
 * 所有检查通过才返回草稿。调用方负责保存，因此半途出错不会写入不完整的教程
 */
function buildCreationDraft(raw, selection, avoid) {
  checkTutorialHeader(raw);
  checkCreationInput(selection.ingredients, selection.flavors, avoid);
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
    id: "", name: creationText(raw.name, CREATION_RULES.maxDishName), baseServings: raw.servings,
    cookMinutes: raw.minutes, difficulty: 2, difficultyLabel: "适中", flavorTags: tags,
    ingredients: [], steps: [], tasteVector: inferTasteVectorFromTags(tags)
  };
  buildTutorialSteps(raw, dish, selected);
  checkCreationFoods(dish, selected, avoid);
  verifyTutorialTotals(dish);
  appendCookingCheck(dish);
  dish.ingredients.sort(mainFoodFirst);
  return dish;
}
