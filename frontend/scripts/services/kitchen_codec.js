/* 第 2 版按固定数量分块，常在开头新增的列表从最早一条开始装入 */
var KITCHEN_FORMAT = 2;
var KITCHEN_SECTIONS = [
  { key: "saved", prefix: "s", label: "收藏", count: 128, newestFirst: false },
  { key: "recipes", prefix: "r", label: "私房菜", count: 4, newestFirst: true },
  { key: "taste", prefix: "t0", label: "口味", count: 1, newestFirst: false },
  { key: "history", prefix: "h", label: "下厨记录", count: 64, newestFirst: true }
].concat(EXTRA_SECTIONS);
// 限制整份资料解压后的总字节数，避免小压缩包在手机上占用过多内存
var KITCHEN_DECODE_LIMIT = 12 * 1024 * 1024;

/* 压缩后转为可放入数据库的字符串，同时记录原始长度以便限量解压 */
function encodeKitchenBlock(value) {
  var content = fflate.strToU8(JSON.stringify(value));
  var zipped = fflate.zlibSync(content);
  var binary = fflate.strFromU8(zipped, true);
  return content.length + ":" + btoa(binary);
}

/* 整份厨房共用解压上限，遇到损坏或不完整的数据时停止合并 */
function decodeKitchenBlock(text, budget) {
  if (typeof text !== "string" || text.length > KITCHEN_SYNC.maxBytes) {
    throw new Error("format");
  }
  var split = text.indexOf(":");
  var size = Number(text.slice(0, split));
  if (split < 1 || !Number.isSafeInteger(size) || size <= 0 || size > budget.remaining) {
    throw new Error("format");
  }
  budget.remaining = budget.remaining - size;
  var binary = atob(text.slice(split + 1));
  var zipped = fflate.strToU8(binary, true);
  var content = fflate.unzlibSync(zipped, { out: new Uint8Array(size + 1) });
  if (content.length !== size) {
    throw new Error("format");
  }
  return JSON.parse(fflate.strFromU8(content));
}

/* 空列表也保留首块，避免把缺失的数据误认为用户清空了列表 */
function packKitchenSection(section, value, blocks) {
  if (section.optional || section.key === "taste") {
    blocks[section.prefix] = encodeKitchenBlock(value);
    return;
  }
  var items = value.slice();
  if (section.newestFirst) {
    items.reverse();
  }
  var total = Math.max(1, Math.ceil(items.length / section.count));
  for (var index = 0; index < total; index = index + 1) {
    var start = index * section.count;
    var rows = items.slice(start, start + section.count);
    blocks[section.prefix + index] = encodeKitchenBlock(rows);
  }
}

/* 已知某类没有变化时，直接沿用之前的编码 */
function packKitchen(kitchen, previous) {
  var blocks = {};
  for (var section of KITCHEN_SECTIONS) {
    var value = kitchen[section.key];
    if (section.optional && value === undefined) {
      continue;
    }
    if (previous && sameKitchenValue(value, previous.kitchen[section.key])) {
      copyKitchenBlocks(previous.blocks, blocks, section.prefix);
    } else {
      packKitchenSection(section, value, blocks);
    }
  }
  return blocks;
}

/* 复制一类数据的全部块，保留其原始顺序和编号 */
function copyKitchenBlocks(source, destination, prefix) {
  for (var name of Object.keys(source)) {
    if (name.startsWith(prefix)) {
      destination[name] = source[name];
    }
  }
}

/* 按编号还原列表，检查缺块、未知字段和不兼容的旧数据 */
function unpackKitchen(blocks) {
  var budget = { remaining: KITCHEN_DECODE_LIMIT };
  var kitchen = emptyKitchen();
  var decoded = 0;
  for (var section of KITCHEN_SECTIONS) {
    if (section.optional || section.key === "taste") {
      var text = blocks[section.prefix];
      if (section.optional && text === undefined) {
        continue;
      }
      if (typeof text !== "string") {
        throw new Error("format");
      }
      kitchen[section.key] = decodeKitchenBlock(text, budget);
      decoded = decoded + 1;
      continue;
    }
    var index = 0;
    while (blocks[section.prefix + index]) {
      var part = decodeKitchenBlock(blocks[section.prefix + index], budget);
      if (!Array.isArray(part) || part.length > section.count) {
        throw new Error("format");
      }
      for (var item of part) {
        kitchen[section.key].push(item);
      }
      index = index + 1;
    }
    if (index === 0) {
      throw new Error("format");
    }
    if (section.newestFirst) {
      kitchen[section.key].reverse();
    }
    decoded = decoded + index;
  }
  if (decoded !== Object.keys(blocks).length || !validKitchen(kitchen)) {
    throw new Error("format");
  }
  return kitchen;
}

/* 只用服务端列出的块还原新版，已删除的块不会从旧缓存中复活 */
function rebuildKitchenBlocks(base, response) {
  if (!Array.isArray(response.names)) {
    throw new Error("format");
  }
  var changes = response.changes || {};
  var blocks = {};
  for (var name of response.names) {
    if (!/^[srth][0-9]+$/.test(name)) {
      throw new Error("format");
    }
    var value = base[name];
    if (Object.prototype.hasOwnProperty.call(changes, name)) {
      value = changes[name];
    }
    if (typeof value !== "string" || !value) {
      throw new Error("format");
    }
    blocks[name] = value;
  }
  return blocks;
}
