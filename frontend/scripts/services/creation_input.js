/* 自创菜表单和云函数在请求模型前使用同一份规则 */
var FOOD_NAME_PATTERN = new RegExp(CREATION_RULES.namePattern);
var INVALID_FOOD = new RegExp(CREATION_RULES.invalidFood, "i");
// 单独核对辣味调料，避免选了不辣却在最后一步加辣油
var HOT_FLAVOR = new RegExp(CREATION_RULES.hotFood);
// 模型常把示例里的肉蛋带进新菜，先检查配料表，再检查没有标克数的操作描述
var EXTRA_MAIN = /鸡蛋|蛋液|鸭蛋|鹌鹑蛋|鸡胸|鸡腿肉|牛肉|猪肉|肉末|肉丝|肉片|肉馅|五花肉|培根|羊肉|排骨|虾仁|鱼片|鱼肉|鸡肉|鸭肉|火腿|香肠/;

/* 限制原料栏为名称，分量、口味和其他要求另写在备注 */
function validCreationName(name) {
  if (typeof name !== "string" || name.length > CREATION_RULES.maxName || INVALID_FOOD.test(name)) {
    return false;
  }
  return FOOD_NAME_PATTERN.test(name) && /[一-鿿A-Za-z]/.test(name);
}

/* 识别忌口别名，正文中的食材也要检查 */
function mentionsAvoided(text, avoid) {
  for (var option of AVOID_INGREDIENT_OPTIONS) {
    if (avoid.includes(option.id) && AVOID_PATTERNS.get(option.id).test(text)) {
      return true;
    }
  }
  return false;
}

/* 手写食材、库存候选和生成结果共用食材编号和忌口分组 */
function creationAvoided(name, avoid) {
  if (!validCreationName(name) || mentionsAvoided(name, avoid)) {
    return true;
  }
  return hasAvoidedIngredient({ ingredients: [creationFood(name)] }, avoid);
}

/* 没选菜系或口味时可以自由搭配，但不能空选、混选辣度或违背忌口 */
function checkCreationInput(foods, flavors, avoid) {
  if (!Array.isArray(foods) || !foods.length || foods.length > CREATION_RULES.maxFoods) {
    throw new Error("请至少选一种食材，最多选 " + CREATION_RULES.maxFoods + " 种");
  }
  if (!Array.isArray(flavors) || flavors.length > CREATION_RULES.maxFlavors) {
    throw new Error("请检查选择的口味");
  }
  var spice = "";
  for (var flavor of flavors) {
    if (!CREATION_RULES.flavors.includes(flavor)) {
      throw new Error("请检查选择的口味");
    }
    if (flavor.includes("辣")) {
      if (spice && spice !== flavor) {
        throw new Error("请选择一种辣度");
      }
      spice = flavor;
    }
    if (flavor === "蒜香" && avoid.includes("garlic")) {
      throw new Error("蒜香和大蒜忌口冲突，请换一种口味");
    }
  }
  for (var name of foods) {
    if (!validCreationName(name)) {
      throw new Error("请检查食材名称");
    }
    if (creationAvoided(name, avoid)) {
      throw new Error(name + "和当前忌口冲突，请换一种食材");
    }
    if (spice === "不辣" && HOT_FLAVOR.test(name)) {
      throw new Error("选择了不辣，请去掉辣味食材");
    }
  }
}

/* 避免把未选择的肉蛋和水产当作调料自动导入 */
function checkAdditionalFoods(dish, selected) {
  for (var food of dish.ingredients) {
    if (!requestedIngredient(food, selected) && EXTRA_MAIN.test(food.name)) {
      throw new Error("请去掉没有选择的主料" + food.name);
    }
  }
  var names = [];
  for (var item of selected) {
    names.push(item.name);
  }
  var text = names.join(" ");
  if (!EXTRA_MAIN.test(text) && !/肉|蛋|牛|羊|鸡|猪|虾|鱼|鸭|里脊/.test(text)) {
    for (var step of dish.steps) {
      if (EXTRA_MAIN.test(step.action)) {
        throw new Error("步骤中出现了未选择的肉蛋或水产");
      }
    }
  }
}
