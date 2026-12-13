/* 用同一批原画生成两种视角的无声短片，手机只播放成片 */
const fs = require("node:fs");
const path = require("node:path");
const child = require("node:child_process");
const events = require("node:events");
const art = require("./studio");
const food = require("./ingredients");
const prep = require("./prep");
const cutting = require("./knife_skills");
const sauce = require("./sauce");
const finishing = require("./finishing_prep");
const stove = require("./stove");
const finish = require("./finish");
const extra = require("./extras");
const output = path.join(__dirname, "../../frontend/assets/motions");
const fps = 20;
const seconds = 4;
const frameCount = fps * seconds;
const quality = 21;
// 勾芡看淋入的瞬间，拍蒜看抬起后的碎瓣
const posterTimes = { thicken: 0.16, crush: 0.8, mince: 0.75, dry: 0.77, coat: 0.93, caramel: 0.87 };
const scenes = {
  wait: [extra.waitClock],
  peel: [extra.peel],
  separate: [extra.separate],
  blend: [extra.blend],
  combine: [extra.addToBowl, "combine"],
  flour: [extra.addToBowl, "flour"],
  whip: [extra.whip],
  air: [extra.airFryer],
  warm: [extra.potAction, "warm"],
  stop: [extra.potAction, "stop"],
  oil: [extra.potAction, "oil"],
  add: [extra.potAction, "add"],
  flip: [extra.potAction, "flip"],
  weigh: [extra.transfer, "weigh"],
  water: [extra.transfer, "water"],
  divide: [extra.pastry, "divide"],
  fill: [extra.pastry, "fill"],
  brush: [extra.pastry, "brush"],
  rise: [extra.pastry, "rise"],
  press: [extra.pastry, "press"],
  layer: [extra.layers],
  slice: [prep.cut, "slice"],
  dice: [cutting.crossCut, "chunks"],
  cubes: [cutting.crossCut, "cubes"],
  segment: [cutting.segment],
  dry: [finishing.dry],
  starch: [finishing.starch],
  coat: [finishing.coat],
  caramel: [finishing.caramel],
  shred: [cutting.julienne],
  mince: [cutting.mince],
  crush: [cutting.crush],
  squeeze: [sauce.squeeze],
  skim: [sauce.skim],
  aroma: [sauce.aroma],
  thicken: [sauce.sauce, "thicken"],
  tomato: [prep.cut, "tomato"],
  knead: [prep.dough],
  whisk: [prep.mix, "whisk"],
  mix: [prep.mix, "mix"],
  marinate: [prep.mix, "marinate"],
  wash: [prep.water, "wash"],
  soak: [prep.water, "soak"],
  drain: [prep.water, "drain"],
  boil: [stove.soup, "boil"],
  blanch: [stove.soup, "blanch"],
  simmer: [stove.soup, "simmer"],
  steam: [stove.steamPot, "steam"],
  steam_fish: [stove.steamPot, "fish"],
  rest: [stove.steamPot, "rest"],
  stir: [stove.stir, [food.pepper, food.cube, food.broccoli], "stir"],
  sear: [stove.stir, [food.cube], "sear"],
  fry: [stove.stir, [food.cube], "fry"],
  egg: [stove.stir, [food.egg], "egg"],
  soften: [stove.stir, [food.tomato], "soften"],
  tomato_egg: [stove.stir, [food.egg, food.tomato, food.egg], "stir"],
  prawn: [stove.stir, [food.shrimp], "sear"],
  greens: [stove.stir, [food.broccoli, food.shrimp], "stir"],
  pork: [stove.stir, [food.pork], "stir"],
  pepper: [stove.stir, [food.pepper], "stir"],
  pepper_pork: [stove.stir, [food.pepper, food.pork], "stir"],
  reduce: [sauce.sauce, "reduce"],
  dress_fish: [finish.plate, "garnish"],
  season_fish: [finish.plate, "fish"],
  season: [finish.plate, "season"],
  pour: [finish.plate, "pour"],
  serve: [finish.plate, "serve"],
  cool: [finish.plate, "cool"],
  oven: [finish.bake, "oven"],
  microwave: [finish.bake, "microwave"]
};

/* 逐帧写入 FFmpeg，编码器忙时先等它处理完，避免占满内存 */
async function renderClip(name, top) {
  const scene = scenes[name];
  const draw = scene[0];
  var filename = name;
  if (top) {
    filename = name + "_top";
  }
  const target = path.join(output, filename);
  const posterTime = posterTimes[name] || 0.4;
  const dimensions = art.width + "x" + art.height;
  const encoder = child.spawn("ffmpeg", [
    "-loglevel", "error", "-y", "-f", "rawvideo", "-pixel_format", "rgba",
    "-video_size", dimensions, "-framerate", String(fps), "-i", "pipe:0",
    "-an", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "veryfast",
    "-crf", String(quality), "-threads", "3", "-movflags", "+faststart", target + ".mp4"
  ], { windowsHide: true, stdio: ["pipe", "ignore", "inherit"] });
  const finished = events.once(encoder, "close");
  for (let frame = 0; frame < frameCount; frame = frame + 1) {
    const time = frame / frameCount;
    /* 每帧从同一个坐标原点开始，防止前一帧的镜头偏移累积 */
    art.brush.setTransform(art.width / 640, 0, 0, art.height / 320, 0, 0);
    art.kitchen();
    draw(time, top, scene[1], scene[2]);
    if (frame === Math.floor(frameCount * posterTime)) {
      fs.writeFileSync(target + ".webp", art.frame.toBuffer("image/webp", 80));
    }
    const ready = encoder.stdin.write(art.frame.data());
    if (!ready) {
      await events.once(encoder.stdin, "drain");
    }
  }
  encoder.stdin.end();
  const exit = await finished;
  if (exit[0] !== 0) {
    throw new Error("视频编码失败 " + filename);
  }
  console.log(filename, fs.statSync(target + ".mp4").size);
}

/* 可用命令行指定要重新导出的动作，默认重新生成全部短片 */
async function renderAll() {
  fs.mkdirSync(output, { recursive: true });
  let names = process.argv.slice(2);
  if (names.length === 0) {
    names = Object.keys(scenes);
  }
  for (const name of names) {
    await renderClip(name, false);
    await renderClip(name, true);
  }
}

renderAll();
