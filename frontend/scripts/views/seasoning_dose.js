/* 按现有量具换算，只给有勺型和容量的调料画勺子 */
var SPOON_PICTURE_LIMIT = 1.15;
var SPOON_FRACTIONS = [
  { value: 0.2, text: "1/5" },
  { value: 0.25, text: "1/4" },
  { value: 1 / 3, text: "1/3" },
  { value: 0.4, text: "2/5" },
  { value: 0.5, text: "半" },
  { value: 0.6, text: "3/5" },
  { value: 2 / 3, text: "2/3" },
  { value: 0.75, text: "3/4" },
  { value: 0.8, text: "4/5" }
];

/* 每种调料采用自己的勺重，其他量具沿用备料表说明 */
function isSpoonMeasure(food) {
  return food.utensilType === "teaspoon" || food.utensilType === "tablespoon";
}

/* 常见分数直接写成半勺、三分之一勺，零头很小时写出上限 */
function spoonLabel(count, unit) {
  if (count < 0.1) {
    return "不足0.1" + unit;
  }
  if (count > 1.04 && count <= SPOON_PICTURE_LIMIT) {
    return "1" + unit + "稍多";
  }
  for (var fraction of SPOON_FRACTIONS) {
    if (Math.abs(count - fraction.value) < 0.025) {
      return "约" + fraction.text + unit;
    }
  }
  return "约" + formatUtensilCount(count) + unit;
}

/* 根据剩余勺数计算填色区域，勺底比勺口窄 */
function spoonLevelPath(ratio) {
  var top = 18 - 8 * Math.sqrt(ratio);
  var left = 14 - 10 * Math.sqrt(ratio);
  var right = 14 + 11 * Math.sqrt(ratio);
  var edge = "M" + left + " " + top + " H" + right;
  var bottom = " Q14 " + (36 - top) + " " + left + " " + top;
  return edge + bottom + "Z";
}

/* 勺子示意一勺内的装量，超过一勺时在右侧标出总勺数 */
function createSeasoningDose() {
  /* 返回当前食材的勺数说明和示意图，非勺类食材返回空值 */
  function spoon() {
    var food = this.food;
    if (!isSpoonMeasure(food)) {
      return null;
    }
    var unit = "小勺";
    if (food.utensilType === "tablespoon") {
      unit = "汤匙";
    }
    var count = food.unitCount;
    var level = "";
    if (count >= 0.1) {
      level = spoonLevelPath(Math.min(1, count));
    }
    return { level: level, text: spoonLabel(count, unit) };
  }

  return {
    template: "#seasoning-dose-template",
    props: ["food", "picture"],
    computed: { spoon: spoon }
  };
}
