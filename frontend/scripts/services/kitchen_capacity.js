/* 分类统计采用数据库 JSON 文本的空格和分隔符，每个块都带写入版本号 */
// 已用空间占总额度的比例达到这个值时，提前提醒用户备份
var KITCHEN_WARNING_RATIO = 0.8;
/* 每次成功保存都会生成新的缓存对象，旧对象释放时对应的统计也随之释放 */
var capacityByCache = new WeakMap();

/* 旧块的版本号可能更短，写入前按本次版本号预留空间 */
function measureKitchenBlocks(blocks, revision) {
  var rows = [];
  var total = '{"blocks": {}, "format": 2}'.length;
  var count = 0;
  for (var section of KITCHEN_SECTIONS) {
    var bytes = 0;
    for (var name of Object.keys(blocks)) {
      if (!name.startsWith(section.prefix)) {
        continue;
      }
      var header = '"' + name + '": [' + revision + ', "';
      bytes = bytes + header.length + blocks[name].length + 2;
      if (count > 0) {
        bytes = bytes + 2;
      }
      count = count + 1;
    }
    rows.push({ field: section.key, label: section.label, bytes: bytes });
    total = total + bytes;
  }
  return { bytes: total, rows: rows };
}

/* 先处理能腾出空间的修改，再尝试体积较小的新增内容 */
function compareKitchenGrowth(first, second) {
  return first.growth - second.growth;
}

/* 某类装不下时保留该类原有云端版本，仍允许其他类正常同步 */
function fitKitchenSections(cloud, desired, nextBlocks) {
  var oldBlocks = cloud.blocks || packKitchen(cloud.kitchen);
  var revision = cloud.revision + 1;
  var before = measureKitchenBlocks(oldBlocks, revision);
  var after = measureKitchenBlocks(nextBlocks, revision);
  var changes = [];
  for (var index = 0; index < KITCHEN_SECTIONS.length; index = index + 1) {
    var growth = after.rows[index].bytes - before.rows[index].bytes;
    changes.push({ section: KITCHEN_SECTIONS[index], growth: growth });
  }
  changes.sort(compareKitchenGrowth);
  var used = before.bytes;
  var pending = [];
  var target = {};
  var blocks = {};
  for (var change of changes) {
    var section = change.section;
    if (section.optional && desired[section.key] === undefined && cloud.kitchen[section.key] === undefined) {
      continue;
    }
    if (change.growth <= 0 || used + change.growth <= KITCHEN_SYNC.maxBytes) {
      used = used + change.growth;
      if (desired[section.key] !== undefined) {
        target[section.key] = desired[section.key];
      }
      copyKitchenBlocks(nextBlocks, blocks, section.prefix);
    } else {
      if (cloud.kitchen[section.key] !== undefined) {
        target[section.key] = cloud.kitchen[section.key];
      }
      copyKitchenBlocks(oldBlocks, blocks, section.prefix);
      pending.push(section.label);
    }
  }
  if (used > KITCHEN_SYNC.maxBytes) {
    throw new Error("size");
  }
  return { target: target, blocks: blocks, pending: pending };
}

/* 先做无损往返验证，再计算需要上传或移除的块 */
function planKitchenWrite(cloud, desired) {
  var previous = null;
  if (cloud.blocks) {
    previous = cloud;
  }
  var packed = packKitchen(desired, previous);
  var plan = fitKitchenSections(cloud, desired, packed);
  var restored = unpackKitchen(plan.blocks);
  if (!sameKitchenValue(restored, plan.target)) {
    throw new Error("format");
  }
  var previousBlocks = cloud.blocks || {};
  plan.put = {};
  plan.remove = [];
  for (var name of Object.keys(plan.blocks)) {
    if (previousBlocks[name] !== plan.blocks[name]) {
      plan.put[name] = plan.blocks[name];
    }
  }
  for (var oldName of Object.keys(previousBlocks)) {
    if (!plan.blocks[oldName]) {
      plan.remove.push(oldName);
    }
  }
  return plan;
}

/* 同步页同时展示云端实占和本机最新内容，未上传的内容单独标出 */
function kitchenCapacity(cache) {
  if (capacityByCache.has(cache)) {
    return capacityByCache.get(cache);
  }
  var local = kitchenForCloud(cache.local);
  var blocks = packKitchen(local);
  var estimate = measureKitchenBlocks(blocks, cache.revision + 1);
  var used = cache.cloudBytes;
  var limit = KITCHEN_SYNC.maxBytes;
  var label = "待联网核对";
  var ratio = 0;
  if (Number.isFinite(used)) {
    label = (used / 1024).toFixed(1) + " / " + limit / 1024 + " KiB";
    ratio = used / limit;
  }
  for (var row of estimate.rows) {
    row.size = (row.bytes / 1024).toFixed(1) + " KiB";
    row.pending = !sameKitchenValue(local[row.field], cache.base[row.field]);
  }
  var summary = {
    label: label,
    percent: Math.min(100, ratio * 100),
    warning: ratio >= KITCHEN_WARNING_RATIO,
    needed: (estimate.bytes / 1024).toFixed(1),
    overflow: estimate.bytes > limit,
    rows: estimate.rows
  };
  capacityByCache.set(cache, summary);
  return summary;
}
