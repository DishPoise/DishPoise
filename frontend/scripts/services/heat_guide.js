/* 数值只用于绘制相对火力，不能换算成温度或电磁炉瓦数 */
var HEAT_LEVELS = {
  "微火": 1, "小火": 2, "文火": 2, "慢火": 2, "中小火": 3, "小中火": 3,
  "中火": 4, "文武火": 4, "中大火": 5, "大中火": 5,
  "大火": 6, "旺火": 6, "武火": 6, "猛火": 6, "急火": 6
};
var PAN_CLIPS = [
  "stir", "sear", "egg", "prawn", "soften", "tomato_egg", "greens", "pork",
  "pepper", "pepper_pork", "reduce", "fry", "boil", "blanch", "simmer",
  "steam", "steam_fish", "rest", "warm", "stop", "add", "oil", "flip"
];
var HEAT_REFERENCES = {
  reduce: { name: "EagerCook · 收汁的判断", url: "https://eagercook.com/zh/techniques/reduction/" },
  boil: { name: "加州大学 · 沸腾与微沸", url: "https://ucanr.edu/sites/default/files/2023-09/388651.pdf#page=3" },
  steam: { name: "湖北省卫健委 · 冷水与热水", url: "https://wjw.hubei.gov.cn/bmdt/jkhb/jkkp/201910/t20191030_153071.shtml" },
  oil: { name: "湖北省卫健委 · 炒菜油温", url: "https://wjw.hubei.gov.cn/bmdt/jkhb/spyy/201910/t20191030_153190.shtml" },
  stove: { name: "新东方烹饪学校 · 火候掌握", url: "https://www.hbxdf.com/news/pengrenfood/2207.html" }
};

/* 口诀根据公开资料改写，描述观察线索，不能用来判定食物是否熟透 */
var HEAT_RHYMES = {
  reduce: { text: "汤汁渐少勤翻动，薄薄挂勺留点汁。", source: "reduce" },
  general: { text: "快炒勤翻动，慢炖看汤面。", source: "stove" },
  boil: { text: "小泡慢冒是微沸，大泡连翻才滚开。", source: "boil" },
  simmer: { text: "汤面轻轻动，小泡慢慢冒。", source: "boil" },
  steam: { text: "蒸鱼等水开，上汽再上盘。", source: "steam" },
  oil: { text: "炒菜热油，不等冒烟。", source: "oil" },
  stir: { text: "旺火快炒，铲子勤跑。", source: "stove" },
  slow: { text: "炖焖火要缓，留住锅中汤。", source: "stove" }
};

/* 先识别关火和复合档位，避免把中小火读成小火 */
function readHeat(text) {
  var words = String(text || "");
  var match = words.match(/关火|熄火|离火|停火|余热|余温|中小火|中大火|小中火|大中火|文武火|[微小中大旺武猛急文慢]火/);
  if (!match) {
    return "";
  }
  if (/关火|熄火|离火|停火|余热|余温/.test(match[0])) {
    return "关火";
  }
  return match[0];
}

/* 只有火力动作的句子展示调火，不把关火一律当成焖制 */
function motionForHeat(setting, text) {
  if (setting === "关火") {
    return "stop";
  }
  if (HEAT_LEVELS[setting] <= 3 && /炖|煮|烧开|煮沸|焖|烧沸/.test(text)) {
    return "simmer";
  }
  return "warm";
}

/* 针对锅里正在发生的变化选择口诀，特殊设备和无需火力的步骤不套用 */
function chooseRhyme(name, level) {
  if (name === "reduce" || name === "soften") {
    return HEAT_RHYMES.reduce;
  }
  if (name === "boil" || name === "blanch") {
    return HEAT_RHYMES.boil;
  }
  if (name === "simmer") {
    if (level && level > 3) {
      return HEAT_RHYMES.boil;
    }
    if (level && level <= 2) {
      return HEAT_RHYMES.slow;
    }
    return HEAT_RHYMES.simmer;
  }
  if (name === "steam_fish") {
    return HEAT_RHYMES.steam;
  }
  if (["oil", "sear", "fry", "egg", "prawn"].includes(name)) {
    return HEAT_RHYMES.oil;
  }
  if (["stir", "greens", "pork", "pepper", "pepper_pork", "tomato_egg"].includes(name) && level >= 5) {
    return HEAT_RHYMES.stir;
  }
  if (["stir", "warm", "add", "flip", "pork", "greens", "pepper", "pepper_pork"].includes(name)) {
    return HEAT_RHYMES.general;
  }
  return null;
}

/* 按本段菜谱原文解析火候，烤箱和微波炉用专门的文字标识 */
function cookingHeat(name, heatText, words) {
  var description = String(heatText || "") + " " + words;
  var heat = { label: "备料", level: 0, onStove: false, rhyme: null };
  if (name === "microwave" || name === "air" || name === "oven") {
    heat.label = "看设备设置";
    var temperature = description.match(/\d{2,3}\s*(?:℃|°C|度)/i);
    var power = description.match(/(?:中高|中低|高|中|低)火|\d+\s*(?:瓦|W)/i);
    if (name === "air" && temperature) {
      heat.label = "空气炸锅 " + temperature[0];
    }
    if (name === "oven" && temperature) {
      heat.label = "烤箱 " + temperature[0];
    }
    if (name === "microwave" && power) {
      heat.label = "微波 " + power[0];
    }
    return heat;
  }
  if (!PAN_CLIPS.includes(name)) {
    if (["serve", "cool", "pour", "dress_fish", "season"].includes(name)) {
      heat.label = "看原步骤";
    }
    return heat;
  }
  heat.onStove = true;
  var setting = readHeat(heatText) || readHeat(words);
  if (name === "rest" || name === "stop" || setting === "关火") {
    heat.label = "关火";
    return heat;
  }
  heat.label = setting || "火力未注明";
  heat.level = HEAT_LEVELS[setting] || 0;
  heat.rhyme = chooseRhyme(name, heat.level);
  return heat;
}

/* 把本地文件名、动作提示、火力和来源组合成可播放的一段 */
function makeCookingClip(name, heat, words) {
  var guide = MOTION_GUIDES[name];
  var angle = "俯视";
  if (name === "oven" || name === "air" || name === "microwave") {
    angle = "近看";
  }
  return {
    name: name,
    title: guide[0],
    tip: guide[1],
    heat: cookingHeat(name, heat, words),
    angle: angle
  };
}
