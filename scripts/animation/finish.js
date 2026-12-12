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

/* 盘里摆放鱼或配菜，依次加入葱丝、酱汁或调料 */
function plate(time, top, style) {
  oval(319,227,209,46,"#85432332");
  place(320,177);
  var depth = 79;
  if (top) {
    depth = 127;
  }
  oval(0,8,212,depth,"#a4b09d",3);
  oval(0,0,211,depth,cream,2);
  oval(0,0,186,depth * 0.83,"#527c67");
  oval(0,0,181,depth * 0.79,cream);
  oval(0,0,154,depth * 0.65,"#efe3c9");
  if (style === "fish" || style === "garnish") {
    place(0,0,0,1.12);
    food.fish(Math.min(1,time * 1.7));
    brush.restore();
  } else {
    const pieces = [food.cube, food.broccoli, food.tomato, food.pepper];
    for (let index = 0; index < 19; index = index + 1) {
      const angle = index * 2.4;
      const radius = Math.sqrt((index + 1) / 20);
      const across = Math.cos(angle) * radius * 125;
      var height = Math.sin(angle) * radius * depth * 0.49;
      if (style === "serve") {
        const progress = Math.max(0, Math.min(1, time * 5 - index * 0.2));
        height = height - 220 * (1 - progress * progress);
      }
      place(across,height,angle,1.16);
      pieces[index % 4]();
      brush.restore();
    }
  }

  /* 同一只小碗沿盘子上方移动，倒出的汁顺着重力落下 */
  const across = Math.sin(time * turn) * 90;
  if (style === "pour" || style === "garnish") {
    if (time > 0.06 && time < 0.91) {
      line("M" + across + " -102 v105","#88482b",7);
      oval(across,4,13,5,"#9d532c");
    }
    place(across + 31,-109,-0.72);
    path("M-44 -9 Q0 83 44 -9Z", "#719888",2);
    oval(0,-9,45,17,cream,2);
    oval(0,-7,40,12,"#8a4926");
    brush.restore();
  }
  if (style === "season" || style === "fish") {
    place(across,-103,Math.sin(time * turn * 3) * 0.3);
    box(-18,-45,36,47,8,cream,2);
    box(-19,-8,38,12,4,"#83a298",2);
    brush.restore();
    for (let index = 0; index < 23; index = index + 1) {
      const age = (time * 3 + index * 0.39) % 1;
      const offset = Math.sin(turn * (time - age * 0.28)) * 90;
      oval(offset + Math.cos(index) * 14,-98 + age * 114,2.4,2.4,cream,0.6);
    }
  }
  brush.restore();
  if (style === "cool") {
    art.steam(time,1 - time);
  }
}

/* 烤箱从侧面看炉腔，近景观察面团膨胀和表面上色 */
function bake(time, close, style) {
  const size = 1 + time * 0.21;
  if (close) {
    place(320,166,0,1.54);
  } else {
    place(320,158);
  }
  box(-213,-127,426,254,21,"#678979",3);
  box(-189,-106,296,210,14,"#2b3633",4);
  box(-175,-93,268,185,10,"#6b4030",1);
  box(-175,74,268,12,5,"#b5b4a1",2);
  for (const center of [-60, 25]) {
    oval(156,center,26,26,"#d4c9ad",2);
    oval(153,center-4,22,22,cream,2);
    line("M154 " + center + " v-18","#4d5e51",4);
  }
  oval(156,82,9,9,"#f0ab39",2);
  if (style === "oven") {
    box(-156,-73,223,6,3,"#ff9460");
    for (const center of [-117,-43,31]) {
      place(center,51 - 10 * time,0,size);
      oval(0,0,31,20,"#ffde91",2);
      brush.save();
      brush.globalAlpha = time;
      oval(0,0,31,20,"#bf6628");
      brush.restore();
      line("M-16 -5 L-9 -13 M-3 -4 L3 -13 M10 -4 L17 -11",cream,3);
      brush.restore();
    }
  } else {
    const position = Math.sin(turn * time);
    oval(-44,58,118,15,"#ccd2c5");
    place(-44 + 20 * position,34 - 4 * Math.cos(turn * time));
    path("M-67 -14 Q-56 44 55 18 L67 -14Z",cream,2);
    oval(0,-14,67,16,"#edbe64",2);
    place(32 * position,-14);
    food.broccoli();
    brush.restore();
    brush.restore();
  }
  brush.restore();
}

module.exports = { plate: plate, bake: bake };
