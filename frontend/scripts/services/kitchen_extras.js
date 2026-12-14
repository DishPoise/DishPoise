/* 列表先按业务编号索引，两个设备分别新增的内容可以同时保留 */
function indexExtraRows(field, rows) {
  var result = Object.create(null);
  for (var item of rows || []) {
    result[extraRowKey(field, item)] = item;
  }
  return result;
}

// 同一项只有一端修改时沿用修改，冲突时沿用用户在同步页做出的选择
function mergeExtraValues(label, base, local, remote, decision) {
  var result = Object.create(null);
  var keys = new Set(Object.keys(remote).concat(Object.keys(local)));
  for (var key of keys) {
    var alreadyAsked = decision.needsChoice;
    var value = mergeKitchenField(base[key], local[key], remote[key], decision);
    if (!alreadyAsked && decision.needsChoice) {
      decision.extraConflict = label;
    }
    if (value !== undefined) {
      result[key] = value;
    }
  }
  return result;
}

/*
 * 把两台设备的扩展资料合并到 target，未开启过的类别保持缺省
 * 库存记录的是剩余总量，两台手机都记着 200 克时，直接相加就多算了一份
 * 因此先按食材编号找到同一项，再比较两端各自做过的修改
 */
function mergeExtraSections(target, base, local, remote, decision) {
  for (var section of EXTRA_SECTIONS) {
    var field = section.key;
    var left = local[field];
    var right = remote[field];
    if (left === undefined && right === undefined) {
      continue;
    }
    if (left === undefined || right === undefined) {
      target[field] = clonePlainData(left || right);
      continue;
    }
    if (field === "stock" || field === "plan") {
      var rows = mergeExtraValues(
        section.label, indexExtraRows(field, base[field]),
        indexExtraRows(field, left), indexExtraRows(field, right), decision
      );
      target[field] = Object.values(rows);
    } else {
      target[field] = mergeExtraValues(section.label, base[field] || {}, left, right, decision);
    }
  }
}

// 复制扩展部分，避免把登录状态或整份页面状态写进云端
function copyExtraSections(source) {
  var result = {};
  for (var section of EXTRA_SECTIONS) {
    var field = section.key;
    if (source[field] !== undefined) {
      result[field] = clonePlainData(source[field]);
    }
  }
  return result;
}

// 关闭扩展功能的设备只使用基础数据，不能将云端的其他资料导出到访客文件
function basicKitchenOnly(kitchen) {
  return { saved: kitchen.saved, recipes: kitchen.recipes, taste: kitchen.taste, history: kitchen.history };
}

// 只有当前账号在本设备明确开启后才允许上传扩展数据
function extraSyncActive() {
  return Boolean(activeKitchen && activeKitchen.cache.expanded === true);
}

/*
 * 根据本机开关选择保存位置，返回这次写入是否成功
 * 登录和同意上传资料是两个独立的选择。开启后只写账号缓存，关闭时才能找回原件
 */
function saveExtraPart(field, value) {
  if (!validExtraField(field, value)) {
    return false;
  }
  if (extraSyncActive()) {
    return saveKitchenPart(field, "", value);
  }
  return writeStoredJson(KITCHEN_KEYS[field], value);
}

// 读取设备上的原始数据，账号扩展数据从不回写这些存储键
function deviceKitchenExtras() {
  var result = {
    settings: syncedSettings(loadUserAccountState(), readStoredJson(AUTO_TUTORIAL_KEY) !== false),
    stock: readStoredJson(KITCHEN_KEYS.stock) || [],
    plan: readStoredJson(KITCHEN_KEYS.plan) || [],
    checks: readStoredJson(KITCHEN_KEYS.checks) || {},
    prices: readStoredJson(KITCHEN_KEYS.prices) || {},
    notes: readStoredJson(KITCHEN_KEYS.notes) || {}
  };
  return result;
}

// 恢复资料时保留昵称、签名、账号登录态和这台设备的统计授权
function applyKitchenExtras(page, source, switched) {
  var data = copyExtraSections(source);
  var defaults = syncedSettings(DEFAULT_ACCOUNT_STATE, true);
  var settings = data.settings || defaults;
  var previous = page.accountState.defaultServings;
  for (var field of SYNC_PROFILE_FIELDS) {
    page.accountState[field] = settings[field];
  }
  Object.assign(page.accountState, settings.region);
  page.accountState.regionSource = "manual";
  page.selectedRegionProvinceName = page.accountState.regionProvince;
  if (switched || previous !== settings.defaultServings) {
    page.currentServings = settings.defaultServings;
  }
  page.autoTutorial = settings.autoTutorial;
  page.stock = stockByForm(data.stock || []);
  page.plan = data.plan || [];
  page.checks = data.checks || {};
  page.dishNotes = data.notes || {};
  page.personalPrices = data.prices || {};
  page.marketPrices = mergePersonalPrices(page.referencePrices, page.personalPrices);
  if (switched) {
    page.editingNote = false;
    page.draftNote = "";
    page.kitchenOpen = false;
    page.foodName = "";
    page.pendingDish = null;
    page.cookingDate = "";
    page.choosingMeal = false;
    page.showScanPopup = false;
    page.fridgeOnly = false;
  }
}
