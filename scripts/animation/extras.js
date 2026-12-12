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
const stove = require("./stove");
const prep = require("./prep");

/* 预热、加油、下料和离火以锅底为参照，便于分清先后动作 */
function potAction(time, top, style) {
  const depth = stove.vessel(top, false);
  if (style === "oil") {
    const radius = Math.max(0, Math.min(1, (time - 0.1) * 1.6));
    oval(0,0,radius * 118, radius * depth * 0.66,"#b18c3a");
    oval(0,0,radius * 97,radius * depth * 0.55,"#edbe58");
    const shift = Math.sin(time * turn) * 44;
    if (time > 0.1 && time < 0.82) {
      line("M" + shift + " -85 v90","#f3bd41",6);
    }
    place(shift,-82,0.65);
    path("M0 0 L-8 -8 L-8 -27 L-27 -43 L-27 -100 L27 -100 L27 -43 L8 -27 L8 -8Z","#f8b92d",3);
    line("M-18 -89 L-18 -46",cream,5);
    box(-11,-15,22,10,3,"#628355",2);
    brush.restore();
  } else if (style === "add") {
    for (let index = 0; index < 17; index = index + 1) {
      const age = Math.min(1, Math.max(0, time * 4 - index * 0.17));
      const height = Math.sin(index * 2.4) * depth * 0.59 - (1 - age * age) * 217;
      place(Math.cos(index * 2.4) * age * 109, height, index + age * 3);
      if (index % 2 === 0) {
        food.cube();
      } else {
        food.broccoli();
      }
      brush.restore();
    }
  } else if (style === "flip") {
    const phase = Math.max(0, Math.min(1, (time - 0.27) * 2.2));
    const jump = 4 * phase * (1 - phase);
    place(85 - time * 74 + jump * 30,12 - 68 * jump,-0.43);
    box(0,-10,211,20,10,"#d59a53",2);
    oval(-44,0,66,21,"#a76d37",2);
    brush.restore();
    var surface = "#ffd682";
    if (phase > 0.5) {
      surface = "#c77931";
    }
    place(12 - phase * 25,-jump * 83);
    brush.scale(1,Math.max(0.06,Math.abs(Math.cos(Math.PI * phase))));
    oval(0,0,69,depth * 0.58,surface,3);
    oval(-16,-7,14,6,"#a55521");
    oval(30,8,19,6,"#e69b4c");
    brush.restore();
  } else {
    var strength = time;
    if (style === "stop") {
      strength = 1 - time;
    }
    for (let index = 0; index < 3; index = index + 1) {
      place(index * 51 - 51,0);
      brush.globalAlpha = strength;
      const bend = 12 * Math.sin(turn * time * 2 + index);
      line("M0 12 q" + bend + " -20 0 -43 t0 -44","#ffc672",5);
      brush.restore();
    }
  }
  brush.restore();
}

/* 量取或倒入液体，用水位变化表达增量，不把毫升等同于克 */
function transfer(time, top, style) {
  if (style === "weigh") {
    var depth = 63;
    if (top) {
      depth = 98;
    }
    box(183,125,274,157,24,"#547763",3);
    box(262,230,116,38,7,"#dbe6ca",2);
    for (let index = 0; index < 6; index = index + 1) {
      if (index < time * 6) {
        box(277 + index * 15,240,10,17,1,"#364f41");
      }
    }
    oval(320,157,120,depth,cream,3);
    oval(320,149,119,depth,"#c9d6cb",2);
    for (let index = 0; index < 7; index = index + 1) {
      const progress = Math.min(1,Math.max(0,time * 5 - index * 0.58));
      const position = 140 + Math.sin(index * 2.4) * 22;
      place(320 + Math.cos(index * 2.4) * 71, position - 225 * (1-progress * progress),index,1.3);
      food.tomato();
      brush.restore();
    }
    return;
  }
  const liquidDepth = prep.bowl(top);
  const fill = Math.min(1,time * 1.2);
  oval(0,2,146 * Math.sqrt(fill),liquidDepth * Math.sqrt(fill),"#84b4b1");
  if (time < 0.86) {
    line("M-39 -144 L-18 2","#d8f8ff",13);
    const ripple = (time * 4) % 1;
    oval(-18,1,44 * ripple,liquidDepth * ripple * 0.41,"#e0f9f8");
    oval(-18,1,39 * ripple,liquidDepth * ripple * 0.34,"#80b7bd");
  }
  place(-55,-112,0.62);
  path("M-24 -80 H41 L30 5 L26 32 L9 10 H-34Z","#c6e2d9");
  line("M-20 -17 H-3 M-19 -37 H-1 M-18 -57 H-2","#376c68",4);
  brush.restore();
  brush.restore();
}

/* 发酵、分团、压扁、包馅和刷面共用案板上的一块面团 */
function pastry(time, top, style) {
  prep.board(top);
  const pressure = Math.sin(time * turn * 2);
  if (style === "divide") {
    for (let index = 0; index < 4; index = index + 1) {
      place((index - 1.5) * (51 + 42 * time),Math.sin(index + time * turn) * 9);
      oval(0,0,25 + time * 9,38,"#ffefc1",2);
      brush.restore();
    }
  } else if (style === "fill") {
    const closed = Math.min(1,time * 1.25);
    oval(0,0,105 - closed * 37,75,"#ffe7b0",3);
    oval(0,0,48 * (1 - closed),43 * (1 - closed),"#a45a39");
    for (let index = 0; index < 9; index = index + 1) {
      place(0,0,index * turn / 9);
      line("M0 -63 Q-16 -34 0 " + (-48 + 48 * closed),"#d69556",3);
      brush.restore();
    }
  } else if (style === "brush") {
    oval(0,0,120,79,"#f7d99d",2);
    const across = Math.sin(time * turn * 1.5) * 81;
    const height = -44 + time * 84;
    place(across,height,0.35);
    box(-10,-172,20,143,10,"#bc8050",2);
    box(-27,-41,54,23,4,"#9fbbaf",2);
    box(-25,-18,50,37,5,"#f3a733",2);
    for (let lineX = -20;lineX <= 20;lineX = lineX + 8) {
      line("M" + lineX + " 0 v18","#b2772c",2);
    }
    brush.restore();
  } else if (style === "rise") {
    oval(0,0,56 + time * 41,45 + time * 38,"#fff0c7",3);
    for (let index = 0;index < 10;index = index + 1) {
      oval(Math.cos(index * 2.4) * 49,Math.sin(index * 2.4) * 32,time * 6,time * 4,"#ecc385");
    }
  } else {
    oval(pressure * 14,0,96 + pressure * 33,64 - pressure * 19,"#ffedbf",3);
    line("M-47 -23 Q0 " + (pressure * 96) + " 57 16","#c88f56",5);
  }
  brush.restore();
}

/* 将夹层逐一落到面包上，俯视观察铺料范围 */
function layers(time, top) {
  prep.board(top);
  const colors = ["#d89148","#74a445","#df5835","#f6d05b","#edac5f"];
  for (let index = 0;index < colors.length;index = index + 1) {
    const age = Math.max(0,Math.min(1,time * 6 - index));
    var offset = -index * 24;
    if (top) {
      offset = -index * 7;
    }
    place(0,offset - 320 * (1 - age * age) + 52,index * 0.07);
    box(-95,-48,190,101,21,colors[index],3);
    if (index === 0 || index === 4) {
      box(-87,-42,174,88,16,"#ffe5ab",1);
    }
    brush.restore();
  }
  brush.restore();
}

/* 炸篮侧面展示进出过程，俯视展示食材之间留出的空隙 */
function airFryer(time, top) {
  const opening = Math.max(0, Math.cos(time * turn));
  if (top) {
    box(165, 21, 310, 274, 55, "#33453f", 4);
    box(178, 36, 284, 245, 45, "#64716a", 3);
    for (let row = 0; row < 3; row = row + 1) {
      for (let column = 0; column < 4; column = column + 1) {
        const index = row * 4 + column;
        const age = Math.min(1, Math.max(0, time * 3 - index * 0.16));
        const height = 81 + row * 77 - (1 - age * age) * 295;
        place(214 + column * 70, height, index * 0.47, 1.26);
        food.cube();
        brush.restore();
      }
    }
    return;
  }
  oval(326,282,181,20,"#77452339");
  box(183,22,274,255,54,"#628775",4);
  box(193,41,254,78,36,"#32463e",3);
  for (const center of [256,384]) {
    oval(center,80,25,25,cream,2);
    line("M" + center + " 79 v-18","#406351",5);
  }
  oval(320,80,7,7,"#ffbf57");
  box(192,134,256,106,16,"#26352e");
  place(320,opening * 36,0,1 + opening * 0.08);
  for (let index = 0;index < 6;index = index + 1) {
    place(-88 + index * 35,141 - opening * 20,index);
    food.cube();
    brush.restore();
  }
  box(-130,138,260,116,24,"#a4bca7",3);
  box(-20,156,40,113,13,"#36433f",3);
  box(-13,163,26,17,5,"#f8a03f");
  brush.restore();
}

/* 分次放料时沿着碗口加入，俯视镜头展示碗内渐渐铺满的过程 */
function addToBowl(time, top, style) {
  const depth = prep.bowl(top);
  for (let index = 0; index < 19; index = index + 1) {
    const age = Math.min(1,Math.max(0, time * 5 - index * 0.21));
    const radius = Math.sqrt((index + 1) / 20);
    const across = Math.cos(index * 2.4) * radius * 114;
    const target = Math.sin(index * 2.4) * radius * depth * 0.77;
    const height = target - (1 - age * age) * 204;
    place(across, height, index * 2.4 + age);
    if (style === "flour") {
      oval(0,0,29,14,"#fff9e0");
    } else {
      food.cube();
    }
    brush.restore();
  }
  brush.restore();
}

/* 打发时打蛋器沿碗底划圆，细小气泡逐渐增多 */
function whip(time, top) {
  const depth = prep.bowl(top);
  oval(0,0,146,depth,"#fff4ce");
  for (let index = 0; index < 60 * time; index = index + 1) {
    const radius = Math.sqrt((index + 1) / 61);
    const angle = index * 2.4 + time * turn;
    oval(Math.cos(angle) * radius * 126,Math.sin(angle) * depth * radius * 0.8,7,5,"#ffffff",0.6);
  }
  const phase = turn * 3 * time;
  place(73 * Math.sin(phase), depth * 0.48 * Math.cos(phase), -0.9 + 0.18 * Math.sin(phase));
  for (const size of [10,23,37]) {
    const curve = "M46 0 C-46 " + (-size * 1.6) + " -46 " + size * 1.6 + " 46 0";
    line(curve, "#405453", 4);
    line(curve, "#bbc8c0", 1.5);
  }
  box(41,-10,164,20,9,"#d28b46",2);
  brush.restore();
  brush.restore();
}

/* 分离蛋黄时只让半透明的蛋清流入碗中 */
function separate(time, top) {
  const depth = prep.bowl(top);
  const reach = Math.min(1,time * 1.6);
  oval(0,0,reach * 98,depth * reach * 0.62,"#fff4c799",1);
  var offset = -86;
  if (top) {
    offset = -46;
  }
  place(Math.cos(turn * time) * 28,offset,Math.sin(turn * time) * 0.19);
  if (time < 0.83) {
    line("M-50 -7 Q-52 45 -44 84","#fff9d6cb",9);
  }
  oval(0,-6,57,20,"#ffefd2",2);
  oval(0,-12,32,28,"#f7aa27",2);
  line("M-20 -20 L-13 -27",cream,5);
  path("M-57 -5 L-39 6 L-19 -3 L-7 11 L9 0 L28 10 L55 -7 Q53 46 0 46 Q-48 45 -57 -5Z","#e5b07c",2);
  brush.restore();
  brush.restore();
}

/* 果皮沿着果实边缘被逐段剥去，展示可食部分 */
function peel(time, top) {
  prep.board(top);
  oval(0,62,92,16,"#95663947");
  oval(0,0,78,72,"#fff2c3",3);
  for (let index = 0; index < 8; index = index + 1) {
    const age = Math.max(0,Math.min(1,time * 10 - index));
    place(0,0,index * turn / 8);
    place(0,-age * 66,age * 0.48);
    path("M0 0 L-29 -65 Q0 -84 29 -65Z","#f59e37",2);
    line("M-9 -51 L-15 -59","#ffda81",4);
    brush.restore();
    brush.restore();
  }
  brush.restore();
}

/* 搅拌杯侧面看液面，俯视看旋涡逐渐形成 */
function blend(time, top) {
  if (top) {
    oval(320,160,146,142,"#497563",3);
    oval(320,160,130,126,"#f3efe0",4);
    oval(320,160,119,115,"#f2ad50",2);
    for (let index = 0; index < 7; index = index + 1) {
      place(320,160,index * turn / 7 + time * turn * 2);
      line("M13 0 Q38 -70 108 -26","#ffda7c",10);
      brush.restore();
    }
    return;
  }
  box(226,202,188,88,21,"#5a836e",3);
  oval(320,251,26,26,"#ebeada",2);
  line("M320 251 L332 237","#394839",4);
  path("M220 54 H420 L394 210 H246Z","#d3dfd5",3);
  path("M233 111 Q320 134 407 111 L392 207 H248Z","#eda547",1);
  for (let index = 0; index < 12; index = index + 1) {
    const angle = index * 2.4 + turn * time * 3;
    place(320 + Math.cos(angle) * 61,158 + Math.sin(angle) * 29,angle,0.83 - time * 0.8);
    food.cube();
    brush.restore();
  }
  box(209,37,222,21,6,"#436355",3);
  line("M239 67 L255 184","#ffffffaa",6);
}

/* 等待动作只表达时间经过，实际时长以菜谱和计时器为准 */
function waitClock(time, top) {
  const angle = turn * time;
  if (top) {
    place(320,161,0,1.14);
  } else {
    oval(320,270,120,18,"#84583733");
    place(320,164,0,1);
    oval(340,0,110,110,"#477761",3);
  }
  oval(0,0,111,111,"#89aa8a",3);
  oval(0,0,96,96,cream,3);
  for (let index = 0; index < 12; index = index + 1) {
    place(0,0,index * turn / 12);
    line("M0 -83 L0 -74","#304139",4);
    brush.restore();
  }
  place(0,0,angle);
  line("M0 13 V-65","#b34a2c",6);
  brush.restore();
  place(0,0,angle / 12 + 0.8);
  line("M0 0 V-49","#234539",8);
  brush.restore();
  oval(0,0,9,9,"#eab059",2);
  brush.restore();
}

module.exports = { separate: separate, peel: peel, blend: blend, waitClock: waitClock, addToBowl: addToBowl, whip: whip, airFryer: airFryer, potAction: potAction, transfer: transfer, pastry: pastry, layers: layers };
