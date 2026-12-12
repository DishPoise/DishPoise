/* 每帧在 640 × 320 的画布坐标上绘制，导出时统一放大 */
const canvas = require("@napi-rs/canvas");
const width = 768;
const height = 384;
const ink = "#45342b";
const cream = "#fff8e4";
const turn = Math.PI * 2;
const frame = canvas.createCanvas(width, height);
const brush = frame.getContext("2d");
brush.scale(width / 640, height / 320);
brush.lineJoin = "round";
brush.lineCap = "round";

/* 用起点和终点色表现锅壁、木板和瓷碗的弧面反光 */
function glaze(left, right, shade, light) {
  const gradient = brush.createLinearGradient(left, 0, right, 0);
  gradient.addColorStop(0, shade);
  gradient.addColorStop(0.28, light);
  gradient.addColorStop(0.74, light);
  gradient.addColorStop(1, shade);
  return gradient;
}

/* 按给定颜色填充形状，边线为零时只保留内部颜色 */
function paint(shape, color, weight) {
  if (color) {
    brush.fillStyle = color;
    brush.fill(shape);
  }
  if (weight > 0) {
    brush.strokeStyle = ink;
    brush.lineWidth = weight;
    brush.stroke(shape);
  }
}

/* 从路径文字画一个轮廓 */
function path(outline, color, weight = 2) {
  const shape = new canvas.Path2D(outline);
  paint(shape, color, weight);
}

/* 椭圆用中心坐标与水平、竖直半径定位 */
function oval(centerX, centerY, radiusX, radiusY, color, weight = 0) {
  const shape = new canvas.Path2D();
  shape.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, turn);
  paint(shape, color, weight);
}

/* 从左上角开始画带圆角的矩形 */
function box(left, top, sizeX, sizeY, radius, color, weight = 0) {
  const shape = new canvas.Path2D();
  shape.roundRect(left, top, sizeX, sizeY, radius);
  paint(shape, color, weight);
}

/* 用曲线表现反光、木纹和水流 */
function line(outline, color, weight) {
  brush.strokeStyle = color;
  brush.lineWidth = weight;
  brush.stroke(new canvas.Path2D(outline));
}

/* 把画笔移到物件中心，绘制结束后由调用处恢复原位 */
function place(centerX, centerY, angle = 0, size = 1) {
  brush.save();
  brush.translate(centerX, centerY);
  brush.rotate(angle);
  brush.scale(size, size);
}

/* 在操作台角落摆放调料盅 */
function condiment(centerX, centerY, color) {
  place(centerX, centerY);
  oval(4, 17, 47, 19, "#653b1d27");
  path("M-43 0 Q-38 32 0 32 Q38 32 43 0Z", glaze(-43, 43, "#aa835b", cream));
  oval(0, 0, 43, 22, cream, 2);
  oval(0, 1, 37, 17, "#d5b68b");
  oval(0, 4, 35, 13, color);
  line("M-23 2 Q-13 -6 7 -5", "#ffffff8c", 2);
  brush.restore();
}

/* 厨房底图固定不动，方便观察锅内的动作 */
function kitchen() {
  box(0, 0, 640, 320, 0, "#efe8d8");
  for (let column = 0; column < 8; column = column + 1) {
    for (let row = 0; row < 2; row = row + 1) {
      box(column * 92 - 40, row * 66 - 26, 89, 63, 5, "#e0e6d9");
    }
  }
  box(0, 102, 640, 218, 0, "#eccda3");
  box(0, 102, 640, 6, 0, "#c09668");
  for (let row = 0; row < 6; row = row + 1) {
    place(0, 123 + row * 41);
    line("M0 0 Q153 6 300 0 T650 1", "#d9b78c", 1.6);
    line("M20 6 Q78 12 184 7 M468 14 Q544 10 640 15", "#f7debd", 2);
    brush.restore();
  }

  /* 靠墙的小调料瓶和木塞 */
  place(68, 112);
  oval(2, 20, 33, 7, "#93643d36");
  path("M-10 -69 H10 V-53 Q24 -48 24 -34 L26 13 Q22 24 -24 17 L-24 -35 Q-23 -46 -10 -53Z", "#ffedb9");
  path("M-21 -31 Q0 -28 21 -31 L22 13 Q0 19 -21 14Z", "#e7a334", 0);
  box(-13, -75, 26, 14, 3, "#be7944", 2);
  line("M-15 -34 L-15 -1", "#ffffffae", 4);
  brush.restore();
  condiment(94, 168, "#864129");
  condiment(35, 204, cream);

  /* 格纹餐巾 */
  place(546, 216, -0.19);
  box(0, 0, 132, 150, 6, "#fbecd7");
  for (let stripe = 0; stripe < 7; stripe = stripe + 1) {
    box(0, 8 + stripe * 22, 132, 8, 0, "#c5694f60");
    box(6 + stripe * 22, 0, 8, 150, 0, "#c5694f60");
  }
  brush.restore();
  place(579, 165, 0.26);
  for (let leaf = 0; leaf < 5; leaf = leaf + 1) {
    place(0, 0, leaf * 0.56 - 1.1);
    path("M0 0 Q-23 -28 0 -49 Q19 -30 0 0Z", "#71935e", 1.6);
    line("M0 0 L0 -36", "#47683e", 1.6);
    brush.restore();
  }
  brush.restore();
}

/* 蒸汽缓慢升起并逐渐消散，不把蒸汽画成油烟 */
function steam(time, intensity) {
  for (let index = 0; index < 5; index = index + 1) {
    const age = (time * 2 + index * 0.37) % 1;
    const drift = 12 * Math.sin(turn * age + index);
    place(228 + index * 45 + drift, 119 - age * 70);
    brush.globalAlpha = Math.sin(age * Math.PI) * intensity;
    line("M0 3 C-20 -15 20 -22 3 -48", "#fffef8", 8);
    brush.restore();
  }
}

module.exports = {
  frame: frame, brush: brush, width: width, height: height, turn: turn,
  path: path, box: box, oval: oval, line: line, place: place, glaze: glaze,
  kitchen: kitchen, steam: steam, cream: cream
};
