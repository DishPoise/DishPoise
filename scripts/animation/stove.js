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
const food = require("./ingredients");

/* 侧面显示炉架，火苗留给页面按当前步骤的火力绘制 */
function burner() {
  oval(326, 275, 211, 31, "#70401639");
  box(134, 244, 372, 50, 16, "#426456", 3);
  box(134, 237, 372, 37, 15, "#9ab19a", 3);
  box(175, 251, 290, 22, 10, "#263e3a");
  box(220, 259, 200, 12, 6, "#172927");
  box(185, 225, 28, 43, 6, "#443d37", 2);
  box(427, 225, 28, 43, 6, "#443d37", 2);
  for (const center of [169, 471]) {
    oval(center, 276, 11, 10, "#f5e6bf", 2);
    line("M" + center + " 276 v-6", "#775435", 3);
  }
  line("M244 283 H396", "#a9bc9d", 2);
}

/* 俯视时镜头对准锅口，能看到铲子的完整路线 */
function topStove() {
  box(144, 6, 352, 310, 24, "#759784", 3);
  oval(320, 158, 158, 146, "#3a554e", 3);
  for (const center of [173, 468]) {
    oval(center, 275, 13, 13, cream, 2);
  }
}

/* 炒锅和汤锅共用同一个锅口坐标，锅壁高度各自不同 */
function vessel(top, deep) {
  if (top) {
    topStove();
    place(320, 158);
  } else {
    burner();
    place(320, 150);
  }
  var depth = 46;
  if (top) {
    depth = 137;
  }
  if (deep) {
    box(-208, -12, 416, 27, 12, "#925634", 3);
    if (!top) {
      path("M-157 2 L-140 68 Q-136 111 0 111 Q136 111 140 68 L157 2Z", glaze(-150,150,"#90402a","#d56e42"),3);
      line("M-139 46 Q-132 83 -63 89", "#f7b76a", 4);
    }
  } else {
    place(136, 0, -0.31);
    box(0, -12, 153, 27, 13, "#a46032", 3);
    line("M49 -5 H134", "#e4a866", 4);
    box(0, -12, 40, 26, 5, "#a29b84", 3);
    brush.restore();
    if (!top) {
      path("M-168 0 Q-145 105 0 105 Q145 105 168 0Z", glaze(-155,155,"#263739","#4c5c58"),3);
      line("M-145 39 Q-113 79 -53 88", "#72817c", 4);
    }
  }
  oval(0, 0, 168, depth + 5, "#c8bc9e", 3);
  oval(0, 0, 161, depth, "#253334", 2);
  oval(0, 4, 145, depth - 8, "#3e4c49");
  return depth;
}

/* 做菜动作由画面右侧伸入，铲面随手柄转动 */
function spatula(centerX, centerY, angle) {
  place(centerX, centerY, angle);
  path("M-40 8 Q-46 -9 -27 -22 L8 -26 L34 -11 L211 -17 Q239 -10 214 6 L34 9 L11 29 L-35 24Z", glaze(-36,220,"#9f532c","#e9ac60"),2.7);
  path("M-33 -4 L-19 -16 L9 -20 L19 -11 L6 18 L-29 12Z", "#a25729",0);
  line("M34 -6 L200 -10 M-19 -12 L-28 3", "#ffd38a", 3);
  oval(209,-6,5,4,"#623e2b");
  brush.restore();
}

/* 让食材沿铲子前方翻起，再按抛物线落回锅心 */
function stir(time, top, types, style) {
  const depth = vessel(top, false);
  const phase = turn * time * 2;
  const sweep = -Math.cos(phase);
  const lift = Math.sin(phase);
  const travel = depth * 0.63;
  if (style === "soften") {
    const coverage = 0.25 + time * 0.75;
    oval(0, 4, 142 * coverage, depth * 0.76 * coverage, "#c34422");
    bubbles(time, depth, 12, "#ffc677");
  }
  if (style === "egg") {
    oval(0, 2, 136, depth * 0.7, "#f6ba27");
  }
  if (style === "fry") {
    oval(0, 2, 139, depth * 0.75, "#c87b28");
    bubbles(time, depth, 46, "#ffde7f");
  }
  for (let index = 0; index < 23; index = index + 1) {
    const radius = Math.sqrt((index + 1) / 24);
    var angle = index * 2.4;
    if (style !== "sear" && style !== "fry") {
      angle = angle + phase;
    }
    const progress = (time * 2 + index * 0.03) % 1;
    const jump = Math.max(0, 1 - Math.pow((progress - 0.4) * 4, 2));
    var across = Math.cos(angle) * radius * 114;
    var vertical = Math.sin(angle) * radius * travel;
    var rotation = Math.sin(angle) * 0.8;
    if (style === "sear" || style === "fry") {
      vertical = vertical + Math.sin(phase + index) * 2;
    } else if (style === "egg" || style === "soften") {
      // 推蛋液和压番茄都贴着锅底进行，食材不离锅
      across = across + sweep * 10;
    } else {
      across = across + sweep * 13;
      if (!top) {
        vertical = vertical - jump * 40;
      }
      rotation = rotation + jump * 1.4;
    }
    place(across, vertical, rotation, 1.03 - 0.1 * (index % 4));
    if (style === "soften") {
      brush.scale(1 + time * 0.18, 1 - time * 0.48);
    }
    if (style === "egg") {
      const solid = Math.min(1,Math.max(0.01,time * 1.8 - index * 0.028));
      brush.scale(solid, solid);
    }
    const draw = types[index % types.length];
    draw(Math.min(1, time * 2));
    brush.restore();
  }
  if (style === "sear" || style === "fry") {
    bubbles(time, depth, 16, "#ffde7f");
  } else if (top) {
    spatula(sweep * 100, -lift * travel, -0.45 + sweep * 0.25);
  } else if (style === "egg" || style === "soften") {
    spatula(sweep * 97, 6 - lift * 9, -0.97 - sweep * 0.17);
  } else {
    spatula(sweep * 104, 13 - Math.max(0, lift) * 56, -0.95 - sweep * 0.25);
  }
  brush.restore();
  if (!top) {
    art.steam(time, 0.5);
  }
}

/* 气泡由小变大后破裂，不同火候控制气泡数量 */
function bubbles(time, depth, count, color) {
  for (let index = 0; index < count; index = index + 1) {
    const age = (time * 4 + index * 0.37) % 1;
    const angle = index * 2.4;
    const radius = Math.sqrt((index + 1) / count);
    const across = Math.cos(angle) * radius * 132;
    const vertical = Math.sin(angle) * radius * depth * 0.76;
    var size = 2 + age * 10;
    if (count < 10) {
      size = size * 0.55;
    }
    brush.save();
    brush.globalAlpha = Math.sin(age * Math.PI);
    oval(across, vertical, size, size * 0.77, color);
    oval(across - size * 0.3, vertical - size * 0.3, size * 0.3, size * 0.21, cream);
    brush.restore();
  }
}

/* 水煮、焯烫和慢炖分别表现整锅翻滚、浸入捞出和小泡微沸 */
function soup(time, top, style) {
  const depth = vessel(top, true);
  var count = 42;
  var color = "#608e8b";
  if (style === "simmer") {
    count = 8;
    color = "#9c5129";
  }
  oval(0, 3, 154, depth - 4, color);
  if (style === "simmer") {
    for (let index = 0; index < 8; index = index + 1) {
      const angle = index * 2.4 + 0.1 * Math.sin(turn * time);
      place(Math.cos(angle) * 101, Math.sin(angle) * depth * 0.48, angle, 0.9);
      food.cube();
      brush.restore();
    }
  }
  if (style === "blanch") {
    const rise = Math.pow(Math.cos(turn * time * 0.5), 4);
    var height = 0;
    if (!top) {
      height = -rise * 83;
    }
    place(0, height, 0, 0.88 + 0.12 * rise);
    line("M56 0 L236 -94", "#314444", 14);
    line("M56 0 L236 -94", "#c5d1be", 8);
    oval(0,5,73,depth * 0.55,"#a8baba",2);
    for (let index = 0; index < 5; index = index + 1) {
      const angle = index * turn / 5;
      place(Math.cos(angle) * 42, Math.sin(angle) * depth * 0.26, angle);
      food.broccoli();
      brush.restore();
    }
    brush.restore();
    brush.save();
    brush.globalAlpha = (1 - rise) * 0.56;
    oval(0, 0, 101, depth * 0.77, color);
    brush.restore();
  }
  bubbles(time, depth, count, "#d1eee4");
  brush.restore();
  if (!top) {
    art.steam(time, count / 48);
  }
}

/* 蒸制时盖子逐渐落下，关火焖制时始终盖紧 */
function steamPot(time, top, style) {
  const depth = vessel(top, true);
  oval(0, 0, 151, depth - 2, "#f2cd88", 2);
  for (let index = -4; index <= 4; index = index + 1) {
    const height = depth * Math.sqrt(1 - index * index / 25);
    box(index * 28 - 3, -height + 5, 6, height * 2 - 10, 3, "#a46639");
  }
  if (style === "fish") {
    brush.save();
    if (!top) {
      brush.scale(1,0.64);
    }
    food.fish(0.7);
    brush.restore();
  }
  var lift = 0;
  if (style !== "rest") {
    lift = Math.max(0, 1 - time * 2.8);
  }
  if (top) {
    place(300 * lift, 0);
    oval(0, 0, 168, 141, glaze(-170,170,"#a96332","#edc480"),3);
    oval(0, 0, 144, 121, "#f7d794",2);
    oval(0, 0, 38, 31, "#78442a",3);
    oval(-3,-6,32,24,"#b77746",2);
  } else {
    place(0, -lift * 79);
    path("M-170 0 Q0 -135 170 0 Q0 96 -170 0Z",glaze(-165,165,"#97452d","#ec915a"),3);
    line("M-120 -11 Q-80 -41 -35 -42", "#ffc889", 6);
    oval(0,-71,30,17,"#73432a",3);
    oval(0,-77,28,12,"#c1844b",2);
  }
  brush.restore();
  brush.restore();
  var amount = 0.89;
  if (style === "rest") {
    amount = 0.36 * (1 - time);
  }
  if (top) {
    amount = amount * 0.4;
  }
  art.steam(time,amount);
}

module.exports = { spatula: spatula, vessel: vessel, stir: stir, soup: soup, steamPot: steamPot };
