/* 本地有监测点时优先用本市价，其余地区沿用石家庄基准，再由其他城市补缺 */
var MARKET_REGIONS = { 河北: "sjz", 山东: "yantai", 江苏: "suzhou" };
var MAX_MARKET_YUAN = 1000;
var MARKET_CATEGORIES = ["veg", "meat", "egg", "grain", "fruit", "seasoning"];
var PRICE_IDS = {
  千张结: "tofu_sheets", 百叶: "tofu_sheets", 老鸭块: "duck", 鸭块: "duck",
  带皮猪后腿肉: "pork_leg", 武昌鱼: "bream_fish"
};
var MARKET_PRICES_LIST = referenceRows(MARKET_REPORTS, "");
for (var marketFood of MARKET_PRICES_LIST) {
  PRICE_IDS[marketFood.name] = marketFood.id;
}

/* 价格只按具体食材匹配，避免把熟米饭按生米计价或把虾仁按整虾计价 */
function marketFoodId(item) {
  var form = foodForm(item.name);
  if (form) {
    return form;
  }
  if (item.name === "羊排") {
    return "";
  }
  if (Object.prototype.hasOwnProperty.call(PRICE_IDS, item.name)) {
    return PRICE_IDS[item.name];
  }
  return item.id;
}

/* 查询本市和同省的采价点，保留原始城市便于在每一行标明出处 */
function preferredMarket(account) {
  if (!account) {
    return "sjz";
  }
  var city = String(account.regionCity || "").replace(/市$/, "");
  for (var report of Object.values(MARKET_REPORTS)) {
    if (report.city === city) {
      return report.source;
    }
  }
  var province = String(account.regionProvince || "").replace(/省$/, "");
  if (Object.prototype.hasOwnProperty.call(MARKET_REGIONS, province)) {
    return MARKET_REGIONS[province];
  }
  return "sjz";
}

/* 一个品种只取一个城市的价格与涨幅，不跨市平均 */
function referenceRows(reports, preferred) {
  var sources = new Set([preferred].concat(Object.keys(reports)));
  var found = new Set();
  var rows = [];
  for (var source of sources) {
    var report = reports[source];
    if (!report) {
      continue;
    }
    for (var item of report.items) {
      if (!found.has(item.id)) {
        found.add(item.id);
        var label = report.city + " " + report.date.slice(5).replace("-", "/");
        rows.push(Object.assign({}, item, { city: report.city, date: report.date, tag: label }));
      }
    }
  }
  return rows;
}

/* 手机只接受已知城市、同一计价单位和有效的监测表，单个来源异常不影响其他城市 */
function validMarketReport(report, local) {
  if (!report || report.source !== local.source || report.city !== local.city || report.unit !== local.unit) {
    return false;
  }
  if (typeof report.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(report.date) || report.date < local.date) {
    return false;
  }
  var day = Date.parse(report.date);
  if (!Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== report.date) {
    return false;
  }
  var origin = local.url.split("/").slice(0, 3).join("/");
  if (typeof report.url !== "string" || !report.url.startsWith(origin + "/")) {
    return false;
  }
  if (!Array.isArray(report.items) || report.items.length < local.items.length) {
    return false;
  }
  var ids = new Set();
  for (var item of report.items) {
    if (!item || typeof item.id !== "string" || !item.id || ids.has(item.id)) {
      return false;
    }
    if (!MARKET_CATEGORIES.includes(item.category) || typeof item.name !== "string" || !item.name.trim()) {
      return false;
    }
    if (!Number.isFinite(item.pricePerJin) || item.pricePerJin <= 0 || item.pricePerJin >= MAX_MARKET_YUAN) {
      return false;
    }
    if (item.changePercent !== null && (!Number.isFinite(item.changePercent) || item.changePercent < -100)) {
      return false;
    }
    ids.add(item.id);
  }
  for (var row of local.items) {
    if (!ids.has(row.id)) {
      return false;
    }
  }
  return true;
}
