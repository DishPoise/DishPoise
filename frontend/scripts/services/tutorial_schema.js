/* 两端共用的教程校验，只从模型输出中读取菜谱字段 */
var TUTORIAL_TIME = /(\d+(?:\.\d+)?)\s*(小时|分钟|秒钟|秒)/g;
var TUTORIAL_OTHER_AMOUNT = /\d\s*(?:千克|公斤|毫升|克|斤|[大小汤茶]勺|[gG]\b|ml\b)|适量|少许|若干/;
var TUTORIAL_UNMEASURED = /(?:加入|放入|调入|撒入|倒入|淋入|拌入|加|放|撒|倒|淋|抹)\s*(?:一点|点|些|一小撮|剩余的|剩下的)?(食盐|盐|白糖|糖|生抽|老抽|料酒|蚝油|香醋|淀粉|食用油)/;
var TUTORIAL_COOKING = ["翻炒", "焯水", "煎制", "烧开", "炖煮", "蒸制", "烘烤", "收汁"];

/* 份数是整份教程换算的依据，拒绝混用其他份数和未知版本 */
function checkTutorialHeader(raw) {
  if (!raw || typeof raw !== "object" || raw.error) {
    throw new Error("这组食材暂时无法搭配，请调整要求");
  }
  if (raw.formatVersion !== CREATION_RULES.tutorialVersion || raw.servings !== CREATION_RULES.baseServings) {
    throw new Error("教程版本或基准份数不符，请重新生成");
  }
  if (!Number.isInteger(raw.minutes) || raw.minutes < 1 || raw.minutes > CREATION_RULES.maxMinutes) {
    throw new Error("教程总时长不合适，请重新生成");
  }
  if (!Array.isArray(raw.steps) || raw.steps.length < CREATION_RULES.minSteps || raw.steps.length > CREATION_RULES.maxSteps) {
    throw new Error("教程步骤不完整，请重新生成");
  }
}

/* 秒数是计时器的唯一来源，正文如果也写了时间，必须与它一致 */
function tutorialTimer(seconds, action) {
  if (!Number.isInteger(seconds) || seconds < 0 || seconds > CREATION_RULES.maxSeconds) {
    throw new Error("计时必须是有效的整数秒");
  }
  var times = Array.from(action.matchAll(TUTORIAL_TIME));
  if (times.length > 1) {
    throw new Error("一步内出现了多段计时");
  }
  if (times.length === 1) {
    var value = Number(times[0][1]);
    var unit = times[0][2];
    if (unit === "分钟") {
      value = value * 60;
    } else if (unit === "小时") {
      value = value * 3600;
    }
    if (Math.round(value) !== seconds) {
      throw new Error("正文时间和计时器不一致");
    }
  }
  return seconds;
}

/* 动作只能引用随应用安装的短片，模型没有权限指定文件或外部链接 */
function tutorialClips(step, motion) {
  var motions = CREATION_RULES.motions;
  if (typeof motion !== "string" || !Object.prototype.hasOwnProperty.call(motions, motion)) {
    throw new Error("示范动作无法识别");
  }
  if (TUTORIAL_COOKING.includes(motion)) {
    if (["常温", "冷藏", "关火"].includes(step.heat) || step.timerSeconds === 0) {
      throw new Error("加热步骤缺少火候或计时");
    }
  }
  var primary = refineMotion(motions[motion], step.title + "，" + step.action);
  var names = [];
  var detected = buildCookingSequence(step);
  for (var clip of detected) {
    if (clip.name !== "weigh" && !names.includes(clip.name)) {
      names.push(clip.name);
    }
  }
  // 先放下料等辅助动作，主要动作不能被句末的关火、装盘遮掉
  if (!names.includes(primary)) {
    var position = 0;
    while (position < names.length && ["oil", "add", "water", "warm"].includes(names[position])) {
      position = position + 1;
    }
    names.splice(position, 0, primary);
  }
  for (var name of names) {
    if (!Object.prototype.hasOwnProperty.call(MOTION_GUIDES, name)) {
      throw new Error("缺少本地动作示范");
    }
  }
  return names;
}

/* 将错误标明到具体步骤，重复步骤不会进入备料表和计时器 */
function buildTutorialSteps(raw, dish, selected) {
  var previous = new Set();
  var seconds = 0;
  for (var index = 0; index < raw.steps.length; index = index + 1) {
    try {
      var source = raw.steps[index];
      var step = readCreationStep(source, dish, selected);
      if (previous.has(source.action.trim())) {
        throw new Error("操作与已列出的步骤重复");
      }
      previous.add(source.action.trim());
      step.clips = tutorialClips(step, source.motion);
      seconds = seconds + step.timerSeconds;
      dish.steps.push(step);
    } catch (error) {
      throw new Error("第 " + (index + 1) + " 步：" + error.message);
    }
  }
  if (seconds > CREATION_RULES.maxSeconds || seconds > raw.minutes * 60) {
    throw new Error("各步计时之和超过了总时长，请重新生成");
  }
}

/* 自动导入前核对每一种食材的本步用量与总量，避免显示时漏掉分次加料 */
function verifyTutorialTotals(dish) {
  var totals = new Map();
  for (var step of dish.steps) {
    for (var id of Object.keys(step.addGrams)) {
      var grams = step.addGrams[id];
      var previous = totals.get(id) || 0;
      totals.set(id, previous + Math.round(grams * 100));
    }
  }
  for (var item of dish.ingredients) {
    if (item.grams > CREATION_RULES.maxGrams || totals.get(item.id) !== Math.round(item.grams * 100)) {
      throw new Error(item.name + "的用量合计有误，请重新生成");
    }
  }
  if (totals.size !== dish.ingredients.length) {
    throw new Error("备料表与步骤的食材不一致");
  }
}
