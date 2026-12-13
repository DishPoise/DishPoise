/* 锅内的高度使用同一份深度参数，俯视和侧面能对上每个动作 */
const art = require("./studio");
const stove = require("./stove");
const brush = art.brush;
const oval = art.oval;
const box = art.box;
const place = art.place;
const line = art.line;

// 用木铲缓慢划过汤汁，展示浓稠后铲痕变得明显
function pushSauce(time, depth, thickness, top) {
  const phase = art.turn * 2 * time;
  const x = 81 * Math.sin(phase);
  const y = Math.cos(phase) * depth * 0.32;
  const trail = Math.sin(phase - 1.1) * 81;
  const end = Math.cos(phase - 1.1) * depth * 0.32;
  if (thickness > 0) {
    line("M" + x + " " + y + " Q0 0 " + trail + " " + end, "#6a301e", 2 + 14 * thickness);
  }
  let angle = -1.04;
  if (top) {
    angle = -0.5;
  }
  stove.spatula(x, y, angle + 0.16 * Math.sin(phase));
}

// 水淀粉分两次从碗沿细细淋下，每次之间留出搅匀时间
function slurry(time, top) {
  const progress = (time * 2) % 1;
  const flow = Math.max(0, Math.sin(Math.PI * Math.min(1, progress * 2)));
  let x = -174;
  let y = -93;
  if (top) {
    x = -184;
    y = -72;
  }
  if (flow > 0.01) {
    line("M" + (x + 39) + " " + (y + 22) + " Q-105 -43 -72 -5", "#fff4d8", 3 + flow * 6);
    oval(-72, -4, 20 * flow, 7 * flow, "#fff3c9");
  }
  place(x, y, 0.65 * flow);
  art.path("M-54 0 Q-40 44 -15 44 H15 Q43 42 54 0Z", "#86a68e", 2);
  oval(0, 0, 54, 22, art.cream, 2);
  oval(0, 0, 47, 17, "#b7c8b7");
  oval(4 * flow, 4, 42 - time * 10, 12, "#fffbea");
  brush.restore();
}

// 收汁从锅中现有的汤汁开始，勾芡则额外展示加水淀粉的过程
function sauce(time, top, style) {
  const depth = stove.vessel(top, false);
  let radius = 138;
  if (style === "reduce") {
    radius = 143 - time * 38;
  }
  oval(0, 1, radius, depth * 0.76 * radius / 138, "#a94221", 1.5);
  oval(0, 1, radius - 5, depth * 0.66 * radius / 138, "#c65f2b");
  for (let index = 0; index < 19; index = index + 1) {
    const age = (time * 3 + index * 0.21) % 1;
    const angle = index * 2.4;
    oval(Math.cos(angle) * radius * 0.79, Math.sin(angle) * depth * 0.44, 5 * age + 1, 3 * age + 1, "#eda451", 1);
  }
  if (style === "thicken") {
    slurry(time, top);
  }
  pushSauce(time, depth, time, top);
  brush.restore();
  art.steam(time, 0.35);
}

// 浅油中轻推蒜粒，颜色从乳白变为浅金色
function aroma(time, top) {
  const depth = stove.vessel(top, false);
  oval(0, 2, 131, depth * 0.63, "#c49647", 1);
  const phase = time * art.turn * 2;
  for (let index = 0; index < 38; index = index + 1) {
    const radius = Math.sqrt((index + 1) / 39);
    const angle = index * 2.4 + phase * 0.62;
    const x = radius * Math.cos(angle) * 99;
    const y = radius * Math.sin(angle) * depth * 0.48;
    place(x, y, angle);
    let color = "#fff6cf";
    if (time > 0.5 + index * 0.01) {
      color = "#f4ce79";
    }
    box(-6, -4, 13, 9, 3, color, 1.3);
    oval(8, 3, 1.9 + Math.cos(phase * 3 + index), 2, "#fff5c3");
    brush.restore();
  }
  let angle = -1.03;
  if (top) {
    angle = -0.5;
  }
  stove.spatula(77 * Math.cos(phase), depth * 0.36 * Math.sin(phase), angle);
  brush.restore();
}

// 勺沿贴着汤面平移，接住的浮沫随勺离开锅口
function skim(time, top) {
  const depth = stove.vessel(top, true);
  oval(0, 1, 145, depth * 0.82, "#ca9556");
  const sweep = Math.min(1, time / 0.72);
  const lift = Math.max(0, (time - 0.72) / 0.28);
  const x = 111 - 204 * sweep - 119 * lift;
  const y = depth * 0.19 * Math.cos(sweep * Math.PI) - lift * 67;
  let height = 13;
  if (top) {
    height = 32;
  }
  place(x, y, -0.2);
  box(12, -6, 235, 13, 6, "#b6c6c2", 2);
  oval(0, 0, 39, height, "#dce5df", 2);
  oval(0, 1, 33, height * 0.75, "#91aba6", 1);
  brush.restore();
  for (let index = 0; index < 34; index = index + 1) {
    const start = 85 - index * 5;
    let across = start;
    let level = depth * 0.18 * Math.sin(start / 55) + Math.cos(index * 3) * 5;
    if (start > x) {
      across = x + Math.sin(index * 5) * 21;
      level = y + height * 0.46 * Math.cos(index * 2);
    }
    oval(across, level, 9, 5, "#ede2c9", 1);
    oval(across - 3, level - 2, 4, 3, art.cream);
  }
  brush.restore();
  art.steam(time, 0.26);
}

// 压板在滤网中压紧菜丝，侧面可看见水滴落进接水碗
function squeeze(time, top) {
  const pressure = Math.sin(time * Math.PI);
  place(320, 175);
  if (!top) {
    art.path("M-125 71 Q-82 146 82 146 L125 71Z", "#8eafa5", 2);
    oval(0, 71, 125, 23, art.cream, 2);
    for (let index = 0; index < 9; index = index + 1) {
      const age = (time * 5 + index * 0.57) % 1;
      oval(14 * index - 56, 20 + 51 * age, pressure * 3, pressure * 6, "#75b5c6", 1);
    }
    art.path("M-143 -52 Q-103 69 103 20 L143 -52Z", "#afbdb5", 2);
    brush.translate(0, -52);
    brush.scale(1, 0.4);
  }
  box(109, -12, 150, 21, 7, "#afbcaf", 2);
  oval(0, 0, 145, 128, "#d6dfd8", 3);
  oval(0, 0, 135, 117, "#507568", 2);
  for (let index = 0; index < 81; index = index + 1) {
    const radius = (76 + pressure * 22) * Math.sqrt(index / 80);
    const angle = 2.4 * index;
    place(radius * Math.cos(angle), radius * Math.sin(angle), angle);
    box(-21, -6, 42, 12, 4, "#abd46f", 1);
    brush.restore();
  }
  if (!top) {
    brush.translate(0, -103 * (1 - pressure));
  }
  oval(0, 0, 88, 82, "#d99b58", 2);
  oval(0, -8, 88, 82, "#efbf79", 2);
  box(-17, -122 + pressure * 58, 34, 114 - pressure * 58, 12, "#a46835", 2);
  brush.restore();
}

module.exports = { sauce: sauce, aroma: aroma, skim: skim, squeeze: squeeze };
