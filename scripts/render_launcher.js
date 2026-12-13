const fs = require("node:fs");
const path = require("node:path");
const canvas = require("@napi-rs/canvas");
const preview = "docs/screenshots/launcher.png";
const background = "#ea6037";
const resource = "android/app/src/main/res";
const drawing = fs.readFileSync("frontend/assets/icons/launcher.svg", "utf8");
const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

/* 根据屏幕密度输出独立图层或自带底色的旧版图标 */
async function render(size, mask, filename) {
  const surface = canvas.createCanvas(size, size);
  const brush = surface.getContext("2d");
  let inset = 0;
  if (mask === "adaptive") {
    inset = size / 6;
  } else {
    brush.fillStyle = background;
    brush.beginPath();
    if (mask === "round") {
      brush.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    } else {
      brush.roundRect(0, 0, size, size, size * 0.23);
    }
    brush.fill();
  }
  const pixels = size - 2 * inset;
  const dimensions = 'width="' + pixels + '" height="' + pixels + '"';
  const source = drawing.replace('width="360" height="360"', dimensions);
  const logo = await canvas.loadImage(Buffer.from(source));
  brush.drawImage(logo, inset, inset, pixels, pixels);
  fs.writeFileSync(filename, surface.toBuffer("image/png"));
}

/* 多种尺寸共用同一张原始矢量图 */
async function renderAll() {
  await render(360, "square", preview);
  for (const density of Object.keys(densities)) {
    const factor = densities[density];
    const folder = path.join(resource, "mipmap-" + density);
    await render(48 * factor, "square", path.join(folder, "ic_launcher.png"));
    await render(48 * factor, "round", path.join(folder, "ic_launcher_round.png"));
    await render(108 * factor, "adaptive", path.join(folder, "ic_launcher_foreground.png"));
  }
}

/* 输出转换错误 */
function reportError(error) {
  console.error(error);
  process.exitCode = 1;
}

renderAll().catch(reportError);
