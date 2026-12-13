/* 自创菜使用已核对的两人份调汁步骤，主料和配菜各自决定熟度 */
var STUDIO_MAINS = [
  {
    name: "鸡胸肉", short: "鸡丁", grams: 240, minutes: 8, heat: "中火",
    prep: "切成约 1.5 厘米的小丁，处理生肉后洗手并更换刀板",
    finish: "摊开煎到能轻松推动再翻炒，挑最大的一块测中心达到 74℃",
    clips: ["dice", "oil", "sear", "stir"]
  },
  {
    name: "虾仁", short: "虾仁", grams: 220, minutes: 3, heat: "中火",
    prep: "挑去虾线，吸干水分",
    finish: "铺开翻面，等最厚处完全变白、不再透明",
    clips: ["drain", "oil", "stir"]
  },
  {
    name: "北豆腐", short: "煎豆腐", grams: 260, minutes: 6, heat: "中火",
    prep: "切一厘米厚的片，轻轻吸去表面水分",
    finish: "平铺煎到边缘金黄再翻面，两面都煎黄、中心热透",
    clips: ["slice", "oil", "sear", "flip"]
  },
  {
    name: "猪里脊", short: "肉丝", grams: 220, minutes: 4, heat: "中大火",
    prep: "逆着肉纹切成筷子粗细的丝，处理生肉后洗手并更换刀板",
    finish: "用锅铲摊开拨散，炒到最粗的肉丝中心也完全熟透",
    clips: ["shred", "oil", "stir"]
  },
  {
    name: "鸡蛋", short: "炒蛋", grams: 150, minutes: 2, heat: "中小火",
    prep: "去壳打散到看不到蛋白丝",
    finish: "倒入蛋液，从边缘往中心推，蛋液完全凝固、中心到 71℃",
    clips: ["egg", "oil", "stir"]
  }
];

var STUDIO_SIDES = [
  { name: "西蓝花", grams: 160, minutes: 3, heat: "大火", blanch: true, action: "掰成小朵，水开后下锅焯到梗能扎透，捞出沥干" },
  { name: "胡萝卜", grams: 120, minutes: 3, heat: "大火", blanch: true, action: "切成薄片，水开后下锅焯到能弯曲，捞出沥干" },
  { name: "青椒", grams: 140, minutes: 2, heat: "中大火", action: "去籽切片，下锅炒到边缘微皱，盛出" },
  { name: "洋葱", grams: 140, minutes: 3, heat: "中火", action: "切成窄条，下锅炒到边缘半透明，盛出" },
  { name: "西葫芦", grams: 160, minutes: 3, heat: "中火", action: "切半月薄片，下锅炒到瓜片变软，盛出" },
  { name: "包菜", grams: 160, minutes: 3, heat: "中大火", action: "洗净沥干，撕小片，下锅翻到叶边卷起，盛出" }
];

var STUDIO_SAUCES = [
  { title: "照烧", source: "家常照烧汁", hint: "甜咸", minutes: 3 },
  { title: "糖醋", source: "糖醋鱼汁", hint: "酸甜", minutes: 1 },
  { title: "鱼香", source: "鱼香碗汁", hint: "香辣", minutes: 1, pepper: true },
  { title: "清炒", source: "清炒薄芡", hint: "清淡", minutes: 1 },
  { title: "酸香", source: "酸香炒菜汁", hint: "酸香", minutes: 1 },
  { title: "葱姜", source: "葱姜焖虾汁", hint: "咸鲜", minutes: 2, ginger: true }
];

var STUDIO_SERVING = ["下饭菜", "盖饭", "拌面"];
var STUDIO_PREP_MINUTES = 9;

/* 从已加载的家用菜谱收集调味汁，避免两份配方日后用量不一致 */
function collectSauces(recipes) {
  var sources = new Map();
  for (var dish of recipes) {
    if (dish.guideNote === undefined || dish.isCustom || dish.reviewReason) {
      continue;
    }
    for (var step of dish.steps) {
      if (step.sauce) {
        sources.set(step.sauce, { dish: dish, step: step });
      }
    }
  }
  return sources;
}

/* 备料表、调味顺序和步骤文字从同一笔投料生成，分次使用的油会自动合计 */
function studioIngredient(dish, step, name, grams, main, source) {
  var id = kitchenIngredientId(name);
  var group = INGREDIENT_AVOID_GROUPS[id] || "";
  if (source) {
    id = source.id;
    group = source.avoidGroup;
  }
  var item = findRecipeInList(dish.ingredients, id);
  if (!item) {
    item = { id: id, name: name, grams: 0, isMain: main, avoidGroup: group };
    dish.ingredients.push(item);
  }
  item.grams = Math.round((item.grams + grams) * 100) / 100;
  step.addGrams[id] = grams;
  return name + " " + grams + " 克";
}

/* 新建步骤并关联本地动作，计时从用户点开始后计算 */
function studioStep(dish, title, heat, minutes, clips) {
  var step = { title: title, heat: heat, timerSeconds: minutes * 60, clips: clips, addGrams: {} };
  dish.steps.push(step);
  dish.cookMinutes = dish.cookMinutes + minutes;
  return step;
}

/* 从原菜取碗汁的实际用量，不引入那道菜的主料 */
function studioSauce(dish, sauce, source) {
  var step = studioStep(dish, "调" + sauce.title + "汁", "常温", 0, ["pour", "mix"]);
  var amounts = [];
  for (var key of Object.keys(source.step.addGrams)) {
    var food = findRecipeInList(source.dish.ingredients, key);
    var grams = source.step.addGrams[key];
    amounts.push(studioIngredient(dish, step, food.name, grams, false, food));
  }
  step.sauce = sauce.title + "汁";
  step.action = "小碗里放" + amounts.join("、") + "，搅匀备用。下锅前再搅一次。";
  if (sauce.title === "照烧") {
    step.action = "先将生姜切片。" + step.action;
  }
}

/* 配菜先做熟再盛出，处理生肉时分开使用砧板和餐具 */
function studioSide(dish, side) {
  var clips = ["slice", "oil", "stir"];
  if (side.blanch) {
    clips = ["wash", "blanch", "drain"];
  }
  var step = studioStep(dish, "备好" + side.name, side.heat, side.minutes, clips);
  var portion = studioIngredient(dish, step, side.name, side.grams, true);
  var action = side.action;
  if (!side.blanch) {
    var oil = studioIngredient(dish, step, "食用油", 6, false);
    action = action.replace("下锅", "锅里加" + oil + "，下锅");
  }
  step.action = portion + action + "。加热约 " + side.minutes + " 分钟。";
}

/* 主料单独加热，熟度和计时随主料改变 */
function studioMain(dish, main) {
  var step = studioStep(dish, "烹调" + main.name, main.heat, main.minutes, main.clips);
  var food = studioIngredient(dish, step, main.name, main.grams, true);
  var oil = studioIngredient(dish, step, "食用油", 10, false);
  step.action = food + main.prep + "。净锅加" + oil + "，油面泛波纹后下料。";
  step.action = step.action + main.finish + "，约 " + main.minutes + " 分钟，盛入干净盘中。";
}

/* 需要主食时把米饭或面条一并记入购物清单 */
function studioStaple(dish, serving) {
  if (serving === "拌面") {
    var step = studioStep(dish, "煮面", "大火", 5, ["boil", "drain"]);
    var noodles = studioIngredient(dish, step, "挂面", 160, true);
    step.action = "水开下" + noodles + "，按包装时间煮约 5 分钟，咬开没有白芯就沥水分碗。";
  }
}

/* 碗汁先煮开再回锅，减少蛋和虾在锅里继续受热的时间 */
function studioFinish(dish, sauce, serving) {
  var step = studioStep(dish, "收汁合炒", "中火", sauce.minutes, ["pour", "reduce", "stir", "serve"]);
  var text = "";
  if (sauce.pepper) {
    text = studioIngredient(dish, step, "泡红椒", 12, false) + "切末，";
    text = text + studioIngredient(dish, step, "大蒜", 6, false) + "拍碎，先用锅底余油炒香。";
  }
  if (sauce.ginger) {
    text = studioIngredient(dish, step, "大葱", 15, false) + "切段，";
    text = text + studioIngredient(dish, step, "生姜", 5, false) + "切丝，先用锅底余油炒香。";
  }
  text = text + "倒入搅匀的碗汁，煮开转中小火，约 " + sauce.minutes + " 分钟，汁略稠时倒回主料和配菜，翻匀热透。";
  if (serving === "盖饭") {
    text = text + "铺到热的" + studioIngredient(dish, step, "熟米饭", 320, true) + "上。";
  } else if (serving === "拌面") {
    text = text + "趁热浇到面上拌匀。";
  }
  step.action = text;
}

/* 同类食材沿用原来的投放顺序 */
function mainFoodFirst(left, right) {
  return Number(right.isMain) - Number(left.isMain);
}

/* 只生成可预览的两人份草稿，保存仍经过现有私房菜编辑器 */
function composeStudioDish(main, side, sauce, serving, source) {
  var dish = {
    id: "", name: sauce.title + side.name + main.short,
    cookMinutes: STUDIO_PREP_MINUTES, baseServings: 2, difficulty: 1, difficultyLabel: "新手",
    steps: [], ingredients: [], flavorTags: [sauce.hint, serving, "自创"]
  };
  if (serving !== "下饭菜") {
    dish.name = dish.name + serving;
  }
  studioSauce(dish, sauce, source);
  studioSide(dish, side);
  studioMain(dish, main);
  studioStaple(dish, serving);
  studioFinish(dish, sauce, serving);
  // 备料表先列主料，步骤仍按实际下锅顺序排列
  dish.ingredients.sort(mainFoodFirst);
  dish.tasteVector = inferTasteVectorFromTags(dish.flavorTags);
  return dish;
}
