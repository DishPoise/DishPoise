/* 使用应用自带的压缩库测试旧版转换、增量传输和超限保护 */
const assert = require("node:assert/strict");
const compression = require("../../../frontend/libs/fflate.min.js");

/* 按数据库的格式计算各块写入后的实际字节数 */
function documentSize(blocks, revision) {
  var rows = [];
  for (var key of Object.keys(blocks)) {
    var text = JSON.stringify(blocks[key]);
    rows.push(JSON.stringify(key) + ": [" + revision + ", " + text + "]");
  }
  var document = '{"blocks": {' + rows.join(", ") + '}, "format": 2}';
  return Buffer.byteLength(document, "utf8");
}

/* 同一份旧记录连续出现两次，也要保留两次评价 */
function makeOldKitchen(app) {
  var kitchen = app.emptyKitchen();
  kitchen.saved = ["steamed_bass", "tomato_egg"];
  kitchen.taste.avoidIngredientIds = ["pepper"];
  kitchen.taste.ranges.saltLevel = [0, 1];
  for (var index = 0; index < 130; index = index + 1) {
    kitchen.history.push({ recipeId: "tomato_egg", stars: 4, dateText: "12-13" });
  }
  var dish = app.clonePlainData(app.RECIPES_DATA[0]);
  dish.id = "custom_old";
  dish.isCustom = true;
  kitchen.recipes.push(dish);
  return kitchen;
}

/* 从旧快照迁移，修改一条记录，验证其他类别和较早的记录都不重传 */
function verifyDelta(app, old) {
  var legacy = { kitchen: old, revision: 1, legacy: true };
  var first = app.planKitchenWrite(legacy, old);
  assert.ok(app.sameKitchenValue(app.unpackKitchen(first.blocks), old));
  var measured = app.measureKitchenBlocks(first.blocks, 2);
  assert.equal(measured.bytes, documentSize(first.blocks, 2));
  var current = { revision: 2, kitchen: old, blocks: first.blocks };
  var changed = app.clonePlainData(old);
  changed.history.unshift({ recipeId: "steamed_bass", recordId: "new", stars: 5 });
  var next = app.planKitchenWrite(current, changed);
  assert.deepEqual(Object.keys(next.put), ["h2"]);
  assert.equal(next.remove.length, 0);
  var response = {
    revision: 3,
    names: Object.keys(next.blocks),
    changes: next.put,
    bytes: documentSize(next.blocks, 3)
  };
  var cache = { base: old, revision: 2, format: app.KITCHEN_FORMAT };
  var loaded = app.readKitchenResponse(cache, 2, response);
  assert.ok(app.sameKitchenValue(loaded.kitchen, changed));
  // 心得随记录传输，清空后只留空的首块，避免旧分块再次带回记录
  var edited = app.clonePlainData(changed);
  edited.history[0].reflection = "下次少放盐";
  var saved = app.planKitchenWrite(loaded, edited);
  assert.deepEqual(Object.keys(saved.put), ["h2"]);
  assert.equal(app.unpackKitchen(saved.blocks).history[0].reflection, "下次少放盐");
  var empty = app.clonePlainData(edited);
  empty.history = [];
  var cleared = app.planKitchenWrite(loaded, empty);
  assert.deepEqual(Array.from(cleared.remove).sort(), ["h1", "h2"]);
  assert.equal(app.unpackKitchen(cleared.blocks).history.length, 0);
  var same = app.planKitchenWrite(loaded, changed);
  assert.equal(Object.keys(same.put).length, 0);
  var missing = Object.assign({}, next.blocks);
  delete missing.h1;

  /* 云端返回不完整的列表时，不能把缺失部分当成已删除 */
  function readIncomplete() {
    app.unpackKitchen(missing);
  }
  assert.throws(readIncomplete, /format/);
  var changedBytes = Buffer.byteLength(JSON.stringify(next.put));
  console.log("增量更新字节数", changedBytes, "完整数据", response.bytes);
}

/* 模拟额度只够新增收藏，验证私房菜保持原来的云端版本，手机保留完整配方 */
function verifyLimit(app, old) {
  var blocks = app.packKitchen(old);
  var cloud = { kitchen: old, revision: 2, blocks: blocks };
  var limit = app.KITCHEN_SYNC.maxBytes;
  assert.equal(limit, 262144);
  var desired = app.clonePlainData(old);
  desired.saved.push("garlic_broccoli");
  desired.recipes[0].name = "本机的新做法";
  for (var index = 0; index < 12; index = index + 1) {
    var dish = app.clonePlainData(old.recipes[0]);
    dish.id = "custom_" + index;
    desired.recipes.push(dish);
  }
  var original = JSON.stringify(desired);
  try {
    app.KITCHEN_SYNC.maxBytes = documentSize(blocks, 3) + 60;
    var plan = app.planKitchenWrite(cloud, desired);
    assert.deepEqual(Object.keys(plan.put), ["s0"]);
    assert.ok(plan.pending.includes("私房菜"));
    assert.ok(app.sameKitchenValue(plan.target.recipes, old.recipes));
    assert.equal(JSON.stringify(desired), original);
  } finally {
    app.KITCHEN_SYNC.maxBytes = limit;
  }
}

/* 概览不展示空分类，但尚未同步的删除操作必须可见 */
function verifyCapacityDisplay(app) {
  var local = app.emptyKitchen();
  var base = app.emptyKitchen();
  var empty = app.kitchenCapacity({ local: local, base: base, revision: 1, cloudBytes: 512 });
  assert.equal(empty.label, "已用不到 1%");
  assert.equal(empty.rows.length, 1);
  assert.equal(empty.rows[0].field, "taste");
  base.saved.push("tomato_egg");
  var limit = app.KITCHEN_SYNC.maxBytes;
  var pending = app.kitchenCapacity({ local: local, base: base, revision: 2, cloudBytes: limit });
  assert.equal(pending.label, "已用 100%");
  assert.equal(pending.rows[0].field, "saved");
  assert.equal(pending.rows[0].pending, true);
}

/* Node 和安卓端使用相同的字节编解码方法 */
function verifyKitchenDelta(app) {
  app.fflate = compression;
  app.btoa = btoa;
  app.atob = atob;
  app.Uint8Array = Uint8Array;
  var old = makeOldKitchen(app);
  verifyDelta(app, old);
  verifyLimit(app, old);
  verifyCapacityDisplay(app);
}

module.exports = verifyKitchenDelta;
