/* 价签识别只读取本地模型和照片，不把用户图片传给服务器 */
var OCR_FOLDER = "libs/ocr/";
var OCR_MAX_EDGE = 1600;
var OCR_MAX_BYTES = 15 * 1024 * 1024;
var OCR_TIMEOUT_MS = 45000;

/* 第一次选图时再加载识别引擎 */
function loadOcrScript(resolve, reject) {
  var script = document.createElement("script");
  script.src = OCR_FOLDER + "tesseract.min.js";
  script.onload = resolve;
  script.onerror = reject;
  document.head.appendChild(script);
}

/* 缩小手机相机的大图，限制识别时的内存占用 */
async function readTagImage(url) {
  var image = new Image();
  image.src = url;
  await image.decode();
  var longest = Math.max(image.width, image.height);
  var scale = Math.min(1, OCR_MAX_EDGE / longest);
  var canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  var context = canvas.getContext("2d");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/* 使用预训练的简体中文模型提取文字，结束后释放工作线程 */
async function recognizeTag(url) {
  var image = await readTagImage(url);
  if (!window.Tesseract) {
    await new Promise(loadOcrScript);
  }
  var folder = new URL(OCR_FOLDER, document.baseURI);
  var worker = await window.Tesseract.createWorker("chi_sim", 1, {
    workerPath: folder.href + "worker.min.js",
    corePath: folder.href + "tesseract-core-lstm.wasm.js",
    langPath: folder.href,
    /* Android 打包时会解压语言包，网页和安装包统一读取原始模型 */
    gzip: false,
    workerBlobURL: false,
    cacheMethod: "none"
  });
  try {
    await worker.setParameters({ tessedit_pageseg_mode: "6" });
    var result = await worker.recognize(image);
    return result.data.text;
  } finally {
    await worker.terminate();
  }
}

/* 价签上可能同时出现总价、重量和单价，优先使用明确的单位报价 */
function parsePriceTag(rawText, market) {
  var text = rawText.toLowerCase().replace(/[ \t]/g, "");
  text = text.replace(/。/g, ".").replace(/：/g, ":");
  var result = { price: "", grams: "", ingredientId: "" };
  var unitPrice = text.match(/(\d+(?:\.\d+)?)元?\/(500克|500g|公斤|千克|kg|斤)/);
  if (unitPrice) {
    result.price = Number(unitPrice[1]);
    result.grams = 500;
    if (["公斤", "千克", "kg"].includes(unitPrice[2])) {
      result.grams = 1000;
    }
  } else {
    var price = text.match(/(?:总价|售价|合计|金额|¥|￥|价格)[:¥￥元]*(\d+(?:\.\d+)?)/);
    if (!price) {
      price = text.match(/(\d+(?:\.\d+)?)元/);
    }
    if (price) {
      result.price = Number(price[1]);
    }
    var weight = text.match(/(\d+(?:\.\d+)?)(公斤|千克|kg|g|克|斤)/);
    if (weight) {
      var multipliers = { "公斤": 1000, "千克": 1000, kg: 1000, g: 1, "克": 1, "斤": 500 };
      result.grams = Math.round(Number(weight[1]) * multipliers[weight[2]]);
    }
  }
  var normalized = normalizeSearchWords(text);
  // 先认出“小番茄”和“猪大排”等完整品名，再考虑较短的名称
  var longest = 0;
  for (var index = 0; index < market.length; index = index + 1) {
    var item = market[index];
    var name = normalizeSearchWords(item.name);
    if (name.length > longest && normalized.includes(name)) {
      result.ingredientId = item.id;
      longest = name.length;
    }
  }
  return result;
}
