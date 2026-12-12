const art = require("./studio");
const brush = art.brush;
const turn = art.turn;
const path = art.path;
const oval = art.oval;
const box = art.box;
const line = art.line;
const place = art.place;
const glaze = art.glaze;
const cream = art.cream;

/* 番茄瓣沿切面留出籽和果肉 */
function tomato() {
  path("M-24 -6 Q-21 17 2 17 Q22 17 25 -7 Q0 -19 -24 -6Z", "#d74723");
  path("M-21 -5 Q-17 10 0 11 Q18 10 22 -6 L2 -12Z", "#ff8361", 1);
  path("M-14 -4 Q-11 5 -4 5 L-1 -8 L6 6 Q15 5 17 -4Z", "#ffca7b", 0);
  oval(8, 0, 3, 1.5, cream);
  oval(-8, -2, 2, 2, cream);
}

/* 鸡蛋带不规则的卷边 */
function egg() {
  path("M-21 5 Q-28 -11 -10 -10 Q-1 -22 9 -9 Q25 -11 20 2 Q24 17 1 11 Q-15 19 -21 5Z", "#ffca43", 1.5);
  line("M-15 -4 Q-9 5 -1 0 Q4 -8 12 -5", "#fff2a1", 4);
  line("M-11 10 Q-4 3 6 8 L14 5", "#eda025", 3);
}

/* 虾仁受热时从灰白逐渐变为橙色 */
function shrimp(progress) {
  path("M-18 10 C-30 -17 13 -27 22 0 Q24 13 9 15 L2 20 L-2 12 L7 7 Q15 -3 1 -4 Q-9 -4 -6 9Z", "#e4caba");
  brush.save();
  brush.globalAlpha = progress;
  path("M-18 10 C-30 -17 13 -27 22 0 Q24 13 9 15 L2 20 L-2 12 L7 7 Q15 -3 1 -4 Q-9 -4 -6 9Z", "#fc9463");
  brush.restore();
  line("M-13 4 L-17 -2 M-9 -6 L-11 -11 M-2 -8 L-2 -14 M10 -6 L13 -10 M15 1 L19 2", "#fff1ce", 3);
}

/* 西蓝花由短梗和三簇花球组成 */
function broccoli() {
  path("M-6 16 L-7 5 L-18 -4 L-12 -9 L0 0 L12 -11 L19 -7 L5 6 L7 16Z", "#ade17d", 1.5);
  oval(-12, -6, 11, 9, "#3d844a", 1.5);
  oval(11, -7, 11, 9, "#619943", 1.5);
  oval(0, -12, 14, 11, "#539345", 1.5);
  line("M-8 -15 Q-4 -21 4 -18 M9 -10 L14 -9 M-17 -7 L-14 -9", "#a4cd65", 3);
}

/* 青椒条有弯曲的边缘 */
function pepper() {
  path("M-28 7 Q-18 -11 4 -6 L26 -10 Q27 0 14 2 Q-6 0 -21 13Z", "#74aa45", 1.5);
  line("M-19 4 Q-12 -5 3 -2 L16 -4", "#c5e57b", 2);
}

/* 肉丝带浅色的纹理 */
function pork() {
  path("M-26 5 L-11 -7 L12 -5 L25 -10 L27 -2 L10 5 L-6 3 L-20 11Z", "#cd8060", 1.6);
  line("M-16 3 L-7 -2 L11 -1", "#f7ba90", 2);
}

/* 带高光的根茎块 */
function cube() {
  path("M-16 -10 L7 -16 L18 -6 L16 12 L-5 17 L-18 8Z", "#e8974d");
  path("M-16 -10 L7 -16 L18 -6 L-5 1Z", "#ffd284", 1);
  line("M-5 1 L-5 14", "#a25c26", 1.5);
}

/* 用椭圆和鳍画一整条鱼，调味阶段逐渐增加姜丝 */
function fish(seasoning) {
  path("M-128 3 Q-90 -60 80 -19 L131 -41 L120 0 L134 33 L82 16 Q-60 60 -128 3Z", "#96b6ad", 3);
  path("M-117 9 Q-32 19 89 2 L81 14 Q-48 54 -117 9Z", cream, 0);
  path("M-45 -30 L-14 -50 L40 -27Z M-34 25 L-9 42 L11 24", "#799b94");
  oval(-95, -4, 8, 8, cream, 2);
  oval(-95, -4, 4, 4, "#272826");
  line("M-75 -25 Q-57 -2 -76 24 M-124 4 L-110 6", "#304946", 3);
  for (let index = 0; index < 3; index = index + 1) {
    place(-38 + index * 36, 0);
    line("M10 -16 L-7 15", "#486660", 3);
    brush.restore();
  }
  for (let index = 0; index < 13 * seasoning; index = index + 1) {
    place(-48 + index * 9, 8 * Math.sin(index * 9), Math.sin(index) * 0.9);
    let color = "#f3ca53";
    if (index % 2 === 0) {
      color = "#548543";
    }
    line("M-22 -8 Q-9 -1 16 6", color, 5);
    brush.restore();
  }
}

module.exports = {
  tomato: tomato, egg: egg, shrimp: shrimp, broccoli: broccoli,
  pepper: pepper, pork: pork, cube: cube, fish: fish
};
