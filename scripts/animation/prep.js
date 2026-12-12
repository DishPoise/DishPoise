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

/* 俯视能看到食材间距，侧面能看到切块厚度 */
function board(top) {
  oval(319,243,226,40,"#70401636");
  place(320,177);
  if (!top) {
    brush.scale(1,0.68);
  }
  box(-214,-118,428,251,40,"#ac6737",3);
  box(-214,-128,428,243,40,"#edb974",3);
  box(-200,-114,400,215,34,"#f8ce8e",1);
  for (let index = 0; index < 8; index = index + 1) {
    place(-157, index * 24 - 95);
    line("M0 0 Q92 8 179 0 T313 0", "#d599565f", 2);
    brush.restore();
  }
  oval(-180,0,9,23,"#b77c48",2);
}

/* 每次向下切时分离一片，再沿着案板平移 */
function cut(time, top, style) {
  board(top);
  const cuts = time * 5;
  const done = Math.floor(cuts);
  const stroke = cuts - done;
  const height = Math.abs(Math.cos(Math.PI * stroke));
  /* 从右边切下一块后，剩余食材相应缩短 */
  const position = 58 - done * 25;
  var rightEdge = position + 25;
  if (stroke >= 0.5) {
    rightEdge = position;
  }
  brush.save();
  brush.beginPath();
  brush.rect(-161,-110,rightEdge + 161,220);
  brush.clip();
  if (style === "tomato") {
    brush.translate(54,0);
    brush.scale(1.25,1.1);
    oval(-44, 2, 58, 52, "#dc512e",3);
    oval(-41,-8,50,40,"#f26542");
    line("M-84 -12 Q-80 -37 -55 -40", "#ffae85",5);
    path("M-44 -52 L-33 -30 L-23 -43 L-26 -21 L-5 -14 L-34 -11 L-45 0 L-42 -23 L-60 -34 L-44 -33Z","#588442");
  } else {
    box(-135,-26,225,60,21,"#ef8630",3);
    box(-123,-20,139,14,7,"#ffbe5a");
  }
  brush.restore();
  for (let index = 0; index <= done; index = index + 1) {
    const separation = Math.min(1, Math.max(0, (cuts - index - 0.5) * 3));
    if (separation === 0) {
      continue;
    }
    const start = 68 - index * 25;
    const destination = 142 - index * 23;
    const across = start + (destination - start) * separation;
    place(across, Math.sin(index * 9) * 47 * separation, separation * index * 0.23);
    if (style === "tomato") {
      food.tomato();
    } else if (style === "shred") {
      box(-5,-38,10,75,3,"#f59d36",1.5);
    } else if (style === "dice") {
      food.cube();
    } else {
      oval(0,0,12,30,"#ffbd5b",1.7);
      oval(0,0,7,18,"#f39537");
    }
    brush.restore();
  }

  if (top) {
    place(position, -10 * height, 0.06 * height);
    box(-6,-82,12,155,5,"#c9d6d2",2);
    box(-11,-150,22,82,8,"#79422a",2);
  } else {
    place(position, -90 * height, -0.07);
    path("M-8 -98 L31 -84 L18 51 L-13 68Z", "#c5d5d4",2);
    path("M-10 -81 L-4 -70 L-6 59 L-12 66Z", "#f7fffd",0);
    box(1,-179,26,94,9,"#855231",3);
  }
  brush.restore();
  brush.restore();
}

/* 揉压时面团向两边展开，松开时回弹 */
function dough(time, top) {
  board(top);
  const rolling = Math.sin(time * turn * 2);
  oval(0,8,121,86,"#a6653d44");
  oval(0,0,113 + rolling * 4,91 + rolling * 9,"#fff0c2",2);
  place(0,rolling * 60,0.04 * rolling);
  box(-184,-8,368,19,8,"#a9683b",2);
  box(-130,-25,260,50,13,"#d59158",3);
  line("M-115 -9 H116",cream,5);
  brush.restore();
  brush.restore();
}

/* 瓷碗口随镜头改变，搅拌轨迹和食材使用同一组坐标 */
function bowl(top) {
  oval(320,260,160,29,"#72381835");
  if (top) {
    place(320,160);
    oval(0,0,160,148,cream,3);
    oval(0,0,148,136,"#a8c0ac",2);
    oval(0,0,131,122,"#f4e8d0",1);
    return 102;
  }
  place(320,146);
  path("M-162 0 Q-148 124 -31 124 L31 124 Q148 124 162 0Z",glaze(-160,160,"#618b7b","#d3dfc5"),3);
  line("M-140 43 Q-5 112 140 43", "#396756",5);
  oval(0,0,163,53,cream,3);
  oval(0,0,153,44,"#5b897b",2);
  return 36;
}

/* 搅蛋用筷子划圈，拌料用木勺带动碗里的食材 */
function mix(time, top, style) {
  const depth = bowl(top);
  const phase = turn * time * 3;
  const across = Math.cos(phase) * 88;
  const vertical = Math.sin(phase) * depth * 0.57;
  if (style === "whisk") {
    oval(0,4,144,depth,"#fbb433");
    for (let index = 0; index < 11; index = index + 1) {
      const angle = index * 2.4 + phase;
      const radius = 0.92 - index * 0.05;
      place(133 * radius * Math.cos(angle), depth * radius * Math.sin(angle),0);
      oval(0,2,11,4,"#ffe18a");
      oval(10,4,3,2,cream);
      brush.restore();
    }
    place(across,vertical,-0.87);
    box(-15,-4,262,9,4,"#b66f35",2);
    place(0,11,-0.08);
    box(-16,-4,265,9,4,"#d89554",2);
    brush.restore();
    brush.restore();
  } else {
    var pieces = [food.cube, food.pepper, food.tomato];
    if (style === "marinate") {
      pieces = [food.pork,food.pepper,food.pork];
    }
    for (let index = 0; index < 23; index = index + 1) {
      const angle = phase * 0.67 + index * 2.4;
      const radius = Math.sqrt((index + 1) / 24);
      place(Math.cos(angle) * radius * 117, Math.sin(angle) * depth * radius * 0.8, angle);
      pieces[index % pieces.length]();
      brush.restore();
    }
    place(across,vertical,-1.03 + 0.18 * Math.sin(phase));
    box(0,-7,238,14,6,"#d39352",2);
    oval(0,0,36,19,"#e1a564",2);
    oval(-5,0,25,11,"#ab6137");
    brush.restore();
  }
  brush.restore();
}

/* 清洗、浸泡和控水共用一只碗，水流和漏勺分别运动 */
function water(time, top, style) {
  const depth = bowl(top);
  oval(0,0,144,depth,"#93c4c6");
  if (style === "drain") {
    place(0,-time * 72);
    line("M65 0 L231 -87","#345248",13);
    oval(0,0,90,depth * 0.7,"#a9b5b0",3);
    for (let index = 0; index < 10; index = index + 1) {
      oval(index * 14 - 66,12,3,3,"#596e66");
      oval(index * 14 - 66,24 + (time * 185 + index * 12) % 58,2,5,"#c2eff4");
    }
  }
  for (let index = 0; index < 7; index = index + 1) {
    const angle = turn * index / 7 + Math.sin(turn * time) * 0.28;
    place(Math.cos(angle) * 65,Math.sin(angle) * depth * 0.48,angle,1.15);
    food.broccoli();
    brush.restore();
  }
  if (style === "drain") {
    brush.restore();
  } else {
    for (let index = 0; index < 4; index = index + 1) {
      const size = (time * 3 + index * 0.25) % 1;
      brush.save();
      brush.globalAlpha = 1 - size;
      brush.strokeStyle = "#e3fcff";
      brush.lineWidth = 3;
      brush.beginPath();
      brush.ellipse(0,0,125 * size,depth * size,0,0,turn);
      brush.stroke();
      brush.restore();
    }
    if (style === "wash") {
      box(-8,-190,16,193,6,"#defbffbd");
      for (let index = 0; index < 9; index = index + 1) {
        const age = (time * 4 + index * 0.27) % 1;
        oval(82 * Math.sin(index * 3) * age, -97 * age * (1 - age),3,5,cream);
      }
    }
  }
  brush.restore();
}

module.exports = { board: board, bowl: bowl, cut: cut, dough: dough, mix: mix, water: water };
