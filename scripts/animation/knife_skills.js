/* 刀工从已经切好的片或条开始，避免演示一步就把整根食材切成丝或丁 */
const art = require("./studio");
const prep = require("./prep");
const brush = art.brush;
const box = art.box;
const oval = art.oval;
const line = art.line;
const place = art.place;
const strokeColor = "#9e5e2e";

// 俯视看落点，侧面用刀刃与案板的距离表现起落
function cutPosition(left, lift, top) {
  if (top) {
    place(left, -lift * 12);
    box(-4, -86, 8, 166, 3, "#e5ede9", 2);
    box(-10, -172, 20, 92, 6, "#955539", 2);
  } else {
    place(left, -lift * 123);
    art.path("M-4 -141 L27 -128 L8 64 L-5 72Z", "#c3d5d3", 2);
    line("M-2 -118 L-2 64", "#fffdf2", 4);
    box(-4, -204, 27, 86, 7, "#854827", 2);
  }
  brush.restore();
}

// 先将几条食材平行摆放，再逐刀横切，分离的部分留在原来的行内
function crossCut(time, top, style) {
  const fine = style === "cubes";
  let width = 36;
  let rows = 3;
  let cuts = 5;
  if (fine) {
    width = 18;
    rows = 6;
    cuts = 9;
  }
  prep.board(top);
  const progress = time * cuts;
  const done = Math.floor(progress);
  const stroke = progress - done;
  const edge = 58 - width * done;
  let end = edge + width;
  if (stroke >= 0.5) {
    end = edge;
  }
  for (let row = 0; row < rows; row = row + 1) {
    const y = (row - rows / 2) * (width + 3);
    box(-143, y, end + 143, width, 4, "#ed8b2f", 2);
    box(-138, y + 3, end + 135, 4, 2, "#ffc16b");
    for (let part = 0; part <= done; part = part + 1) {
      const age = progress - part - 0.5;
      if (age < 0) {
        continue;
      }
      const shift = Math.min(1, age * 3);
      const start = 58 - part * width;
      const offset = (55 - part * 4 + 3 * Math.sin(row + part)) * shift;
      const angle = Math.sin(row * 3 + part) * shift * 0.09;
      place(start + offset, y, angle);
      box(0, 0, width, width, 3, "#f39233", 1.6);
      box(3, 3, width - 6, width * 0.28, 2, "#ffcb79");
      brush.restore();
    }
  }
  const travel = Math.max(0, (stroke - 0.65) / 0.35);
  cutPosition(edge - width * travel, Math.abs(Math.cos(Math.PI * stroke)), top);
  brush.restore();
}

// 葱从整根开始横切，每段保持接近的长度
function segment(time, top) {
  prep.board(top);
  const progress = time * 5;
  const count = Math.floor(progress);
  const stroke = progress - count;
  const edge = 56 - count * 42;
  let end = edge + 42;
  if (stroke >= 0.5) {
    end = edge;
  }
  for (let row = 0; row < 4; row = row + 1) {
    const y = row * 22 - 42;
    box(-152, y, end + 152, 18, 5, "#67a058", 1.8);
    box(-147, y + 3, end + 145, 4, 2, "#c7da83");
    for (let index = 0; index <= count; index = index + 1) {
      const age = progress - index - 0.5;
      if (age < 0) {
        continue;
      }
      const movement = Math.min(1, age * 3);
      place(56 - index * 42 + (65 - index * 6) * movement, y, Math.sin(row + index) * movement * 0.11);
      box(0, 0, 42, 18, 4, "#77ab5f", 1.7);
      box(1, 3, 38, 4, 2, "#c7da83");
      oval(1, 9, 3, 8, "#d5e59d", 1);
      brush.restore();
    }
  }
  cutPosition(edge - 42 * Math.max(0, (stroke - 0.65) / 0.35), Math.abs(Math.cos(Math.PI * stroke)), top);
  brush.restore();
}

// 长片叠放后顺着长度切，保留每根细丝的方向和长度
function julienne(time, top) {
  prep.board(top);
  const progress = time * 10;
  const count = Math.floor(progress);
  const stroke = progress - count;
  const edge = 38 - count * 10;
  let end = edge + 10;
  if (stroke >= 0.5) {
    end = edge;
  }
  for (let layer = 2; layer >= 0; layer = layer - 1) {
    const left = -97 - layer * 5;
    box(left, -61 + layer * 4, end - left, 120, 6, "#f5ae46", 2);
  }
  for (let index = 0; index <= count; index = index + 1) {
    const age = progress - index - 0.5;
    if (age < 0) {
      continue;
    }
    const slide = Math.min(1, age * 2);
    const x = 43 - index * 10 + slide * (93 - 6 * index);
    place(x, 6 * Math.sin(index) * slide, 0.04 * slide * Math.cos(index));
    box(-5, -61, 10, 120, 3, "#ffbc56", 1.5);
    line("M-2 -56 V51", "#ffe29a", 2);
    brush.restore();
  }
  cutPosition(edge - 10 * Math.max(0, (stroke - 0.65) / 0.35), Math.abs(Math.cos(Math.PI * stroke)), top);
  brush.restore();
}

// 从散开的蒜粒开始，每轮切过后让碎粒变小，最后留出时间看成品
function mince(time, top) {
  prep.board(top);
  const progress = Math.min(time / 0.86, 1);
  const wave = progress * 3;
  const sweep = Math.cos(wave * Math.PI);
  const edge = 102 * sweep;
  for (let index = 0; index < 23; index = index + 1) {
    const angle = index * 2.4;
    const radius = Math.sqrt((index + 1) / 24);
    const x = Math.cos(angle) * radius * 90;
    const y = Math.sin(angle) * radius * 54;
    let passes = Math.floor(wave);
    if (passes < 3 && passes % 2 === 0 && x > edge) {
      passes = passes + 1;
    } else if (passes % 2 === 1 && x < edge && passes < 3) {
      passes = passes + 1;
    }
    const number = Math.pow(2, passes);
    const size = 12 / Math.sqrt(number);
    for (let piece = 0; piece < number; piece = piece + 1) {
      const drift = Math.sqrt(piece) * 4.7;
      place(x + Math.cos(piece * 2.4) * drift, y + Math.sin(piece * 2.4) * drift, angle + piece);
      box(-size, -size * 0.7, size * 2, size * 1.4, 3, "#fff1bd", 1);
      brush.restore();
    }
  }
  cutPosition(edge, Math.abs(Math.cos(progress * Math.PI * 17)), top);
  brush.restore();
}

// 宽面向下压开去皮蒜瓣，抬起后显示裂开的纹路
function crush(time, top) {
  prep.board(top);
  const pressure = Math.min(1, Math.max(0, (time - 0.32) * 8));
  const lift = Math.min(1, Math.abs(time - 0.38) * 4);
  for (let index = 0; index < 3; index = index + 1) {
    place(-72 + index * 61, 13 * Math.cos(index * 3), 0.5 - index * 0.45);
    brush.scale(1 + pressure * 0.29, 1 - pressure * 0.2);
    art.path("M-9 -32 Q25 -6 15 21 Q-4 38 -22 14 Q-27 -4 -9 -32Z", "#fff0bc", 2);
    if (pressure > 0) {
      line("M-13 -21 L-4 -2 L-9 5 L-3 25 M-4 -2 L12 10", strokeColor, 2);
    }
    brush.restore();
  }
  if (top) {
    place(-16, -lift * 120);
    box(-110, -48, 225, 96, 7, "#bacbc9", 2);
    line("M-105 36 H110", "#f7fffe", 8);
    box(115, -32, 113, 26, 6, "#975733", 2);
  } else {
    place(-16, -111 * lift - 6);
    box(-110, -32, 225, 59, 6, "#bacbc9", 2);
    line("M-105 20 H110", "#f7fffe", 6);
    box(115, -26, 113, 21, 6, "#975733", 2);
  }
  brush.restore();
  brush.restore();
}

module.exports = { segment: segment, crossCut: crossCut, julienne: julienne, mince: mince, crush: crush };
