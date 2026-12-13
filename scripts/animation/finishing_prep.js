/* 补足备料和下锅之间的几个动作，用状态变化区分调浆、上浆和勾芡 */
const art = require("./studio");
const stove = require("./stove");
const prep = require("./prep");
const food = require("./ingredients");
const brush = art.brush;
const oval = art.oval;
const box = art.box;
const place = art.place;
const line = art.line;

// 厨房纸接触湿润的表面后逐渐显出水印，最后抬起
function dry(time, top) {
  prep.board(top);
  const contact = Math.min(1, time * 3, (1 - time) * 3);
  const moisture = Math.min(1, Math.max(0, (time - 0.3) * 3));
  for (let index = 0; index < 3; index = index + 1) {
    place(-79 + index * 75, 12, 0.13 * Math.sin(index));
    box(-28, -41, 58, 89, 11, "#d9957a", 2);
    line("M-18 -26 L15 -35 M-15 -13 L15 -21 M-17 1 L15 -5", "#f7c3a7", 3);
    if (moisture < 1) {
      oval(5, 15, 7 - moisture * 6, 9 - moisture * 8, "#d8edf8");
      oval(-13, 30, 5 - moisture * 4, 6 - moisture * 5, "#d8edf8");
    }
    brush.restore();
  }
  let offset = 155;
  if (!top) {
    offset = 205;
  }
  place(0, 5 - offset * (1 - contact));
  box(-128, -60, 256, 124, 6, "#fffdf3", 1.5);
  for (let index = 0; index < 9; index = index + 1) {
    const x = index * 29 - 116;
    line("M" + x + " -57 v117", "#ece6d5", 1);
  }
  if (moisture > 0) {
    for (const x of [-77, 0, 77]) {
      oval(x, 6, 27 * moisture, 39 * moisture, "#c8b69890");
    }
  }
  brush.restore();
  brush.restore();
}

// 搅拌时碗底的粉团由大变小，水色逐渐变得均匀
function starch(time, top) {
  const depth = prep.bowl(top);
  const angle = art.turn * time * 3;
  const mixed = Math.min(1, time * 1.35);
  oval(0, 0, 142, depth, "#9bb9b8");
  brush.save();
  brush.globalAlpha = mixed;
  oval(0, 0, 142, depth, "#fff9e4");
  brush.restore();
  for (let index = 0; index < 15; index = index + 1) {
    const spin = angle * 0.72 + index * 2.4;
    const radius = 0.25 + 0.038 * index;
    const size = 17 * (1 - mixed) + 1;
    oval(115 * radius * Math.cos(spin), depth * radius * Math.sin(spin), size, size * 0.7, art.cream);
  }
  place(83 * Math.cos(angle), depth * 0.6 * Math.sin(angle), -0.82);
  box(-9, -5, 220, 10, 4, "#b87740", 2);
  box(-9, 8, 220, 10, 4, "#d9944a", 2);
  brush.restore();
  brush.restore();
}

// 肉条只裹上一层薄浆，最后提起一条观察挂浆情况
function coat(time, top) {
  const depth = prep.bowl(top);
  const progress = Math.min(1, time / 0.75);
  const angle = art.turn * progress * 2;
  const lift = Math.max(0, (time - 0.75) * 4);
  oval(0, 0, 139, depth, "#d9b795");
  for (let index = 0; index < 19; index = index + 1) {
    const spin = angle * 0.7 + index * 2.4;
    const radius = Math.sqrt((index + 1) / 20);
    const x = 106 * radius * Math.cos(spin);
    const y = depth * 0.69 * radius * Math.sin(spin);
    place(x, y, spin, 1.2);
    food.pork();
    brush.globalAlpha = progress * 0.6;
    line("M-14 3 L-6 0 L19 -5", art.cream, 5);
    brush.restore();
  }
  const x = 64 * Math.cos(angle);
  const y = depth * 0.54 * Math.sin(angle) - lift * 67;
  place(x, y, -0.9);
  box(-5, -12, 238, 9, 4, "#bd7e46", 2);
  box(-5, 5, 238, 9, 4, "#d9944a", 2);
  brush.restore();
  if (lift > 0) {
    place(x, y, 0.6, 1.45);
    food.pork();
    line("M-14 2 L-5 -2 L16 -5", "#ffdfbd", 5);
    brush.restore();
  }
  brush.restore();
}

// 浅色糖粒融化后变为浅琥珀色，停留一小段时间供观察
function caramel(time, top) {
  const depth = stove.vessel(top, false);
  const progress = Math.min(1, time * 1.2);
  const angle = progress * art.turn * 2;
  oval(0, 3, 110, depth * 0.6, "#eac983");
  brush.save();
  brush.globalAlpha = progress;
  oval(0, 3, 110, depth * 0.6, "#c66b18");
  brush.restore();
  for (let index = 0; index < 55; index = index + 1) {
    const spin = angle + index * 2.4;
    const radius = Math.sqrt((index + 1) / 56);
    const x = 98 * radius * Math.cos(spin);
    const y = depth * 0.5 * radius * Math.sin(spin);
    if (progress < 0.65) {
      const size = 11 - 15 * progress;
      box(x, y, size, size, 1, "#fff8d9", 0.6);
    } else {
      oval(x, y, 2 + Math.sin(index + angle), 2, "#f7c76b");
    }
  }
  stove.spatula(77 * Math.cos(angle), depth * 0.38 * Math.sin(angle), -0.8);
  brush.restore();
}

module.exports = { dry: dry, starch: starch, coat: coat, caramel: caramel };
