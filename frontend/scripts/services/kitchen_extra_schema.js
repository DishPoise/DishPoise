/* 复用已有的分块协议，每一类扩展数据独立压缩，未开启时不创建这些块 */
var EXTRA_SECTIONS = [
  { key: "settings", prefix: "t1", label: "个人设置", optional: true },
  { key: "stock", prefix: "t2", label: "冰箱", optional: true },
  { key: "plan", prefix: "t3", label: "菜单", optional: true },
  { key: "checks", prefix: "t4", label: "采购勾选", optional: true },
  { key: "prices", prefix: "t5", label: "个人菜价", optional: true },
  { key: "notes", prefix: "t6", label: "菜谱笔记", optional: true }
];

// 只有这里列出的个人选项和下方单独处理的省市、教程偏好可以随账号同步
var SYNC_PROFILE_FIELDS = [
  "avatarColor", "gender", "ageGroup", "householdType",
  "cookingSkillLevel", "dietaryGoal", "defaultServings", "dailyBudgetYuan"
];

// 每种食材的库存上限以克计，笔记和名称的长度按输入框字符数计算
var STOCK_GRAMS_LIMIT = 100000;
var RECIPE_NOTE_LIMIT = 100;
var KITCHEN_TEXT_LIMIT = 256;
// 单个列表或字典能接受的条目数，读取备份前也要核对
var MAX_SAVED_ROWS = 10000;

// 只复制用户同意同步的选项，省市作为整体处理，坐标和权限留在设备
function syncedSettings(account, autoTutorial) {
  var settings = {};
  var clean = normalizeUserAccountState(account);
  for (var field of SYNC_PROFILE_FIELDS) {
    settings[field] = clean[field];
  }
  settings.region = {
    regionProvince: clean.regionProvince,
    regionCity: clean.regionCity,
    regionCode: clean.regionCode
  };
  settings.autoTutorial = autoTutorial;
  return settings;
}

// 表单、备份和云端响应都只能包含约定的字段
function exactFields(value, names) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  for (var key of Object.keys(value)) {
    if (!names.includes(key)) {
      return false;
    }
  }
  return true;
}

// 账号凭据、匿名统计授权和设备设置不在同步范围
function validSyncedSettings(settings) {
  var names = SYNC_PROFILE_FIELDS.concat(["region", "autoTutorial"]);
  if (!exactFields(settings, names) || typeof settings.autoTutorial !== "boolean") {
    return false;
  }
  var region = settings.region;
  if (!exactFields(region, ["regionCity", "regionProvince", "regionCode"])) {
    return false;
  }
  if (!validKitchenText(region.regionProvince) || !validKitchenText(region.regionCity)) {
    return false;
  }
  if (typeof region.regionCode !== "string" || !/^\d{6}$/.test(region.regionCode)) {
    return false;
  }
  var clean = normalizeUserAccountState(settings);
  for (var field of SYNC_PROFILE_FIELDS) {
    if (clean[field] !== settings[field]) {
      return false;
    }
  }
  return true;
}

// 限制名称和编号的长度，旧数据缺字段时停止合并并保留原件
function validKitchenText(text) {
  return typeof text === "string" && Boolean(text.trim()) && text.length <= KITCHEN_TEXT_LIMIT;
}

// 库存按食材编号合并，菜单按日期和菜谱编号合并
function extraRowKey(field, row) {
  if (field === "stock") {
    return row.id;
  }
  return row.date + "/" + row.recipeId;
}

// 确认库存和菜单不会因重复编号、负数或缺少食材名称而产生错误的采购量
function validExtraRows(field, rows) {
  if (!Array.isArray(rows) || rows.length > MAX_SAVED_ROWS) {
    return false;
  }
  var seen = new Set();
  for (var item of rows) {
    if (!item || !validKitchenText(item.name)) {
      return false;
    }
    if (field === "stock") {
      if (!exactFields(item, ["id", "name", "grams", "nameMarkdown"]) || !validKitchenText(item.id)) {
        return false;
      }
      if (!Number.isFinite(item.grams) || item.grams <= 0 || item.grams > STOCK_GRAMS_LIMIT) {
        return false;
      }
      if (item.nameMarkdown !== undefined && !validKitchenText(item.nameMarkdown)) {
        return false;
      }
    } else {
      if (!exactFields(item, ["date", "recipeId", "name", "servings"]) || !validKitchenText(item.recipeId)) {
        return false;
      }
      if (!validMealDate(item.date) || item.servings !== validServingCount(item.servings)) {
        return false;
      }
    }
    var key = extraRowKey(field, item);
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
  }
  return true;
}

// 用本地日历识别二月天数和月份越界，兼容旧版不补零日期
function validMealDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{1,2}-\d{1,2}$/.test(value)) {
    return false;
  }
  var parts = value.split("-");
  var month = Number(parts[1]);
  var day = Number(parts[2]);
  var date = new Date(Number(parts[0]), month - 1, day);
  return date.getMonth() === month - 1 && date.getDate() === day;
}

// 勾选、个人价和笔记都按键保存，拒绝无效值
function validExtraMap(field, items) {
  if (!items || typeof items !== "object" || Array.isArray(items)) {
    return false;
  }
  var keys = Object.keys(items);
  if (keys.length > MAX_SAVED_ROWS) {
    return false;
  }
  for (var key of keys) {
    if (!validKitchenText(key) || Object.prototype.hasOwnProperty.call(Object.prototype, key)) {
      return false;
    }
    var item = items[key];
    if (field === "checks" && typeof item !== "boolean") {
      return false;
    }
    if (field === "notes" && (typeof item !== "string" || item.length > RECIPE_NOTE_LIMIT)) {
      return false;
    }
    if (field === "prices") {
      if (!exactFields(item, ["price", "day"]) || !validMealDate(item.day)) {
        return false;
      }
      if (!Number.isFinite(item.price) || item.price <= 0) {
        return false;
      }
    }
  }
  return true;
}

// 从备份或离线缓存恢复时，先验证每一个准备参与合并的块
function validExtraSections(source) {
  if (!source || typeof source !== "object" || Array.isArray(source)) {
    return false;
  }
  for (var section of EXTRA_SECTIONS) {
    var value = source[section.key];
    if (value !== undefined && !validExtraField(section.key, value)) {
      return false;
    }
  }
  return true;
}

// 每个扩展块都可以单独缺省，旧版厨房只含基础数据
function validExtraField(field, value) {
  if (field === "settings") {
    return validSyncedSettings(value);
  }
  if (field === "stock" || field === "plan") {
    return validExtraRows(field, value);
  }
  return validExtraMap(field, value);
}
