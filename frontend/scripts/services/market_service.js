/* 价签示例和每斤单价换算 */
/* 保留原版支持的食材，未出现在周报中的食材仅使用手动录入的价格 */
var EXTRA_PRICE_ITEMS = [
  { id: "broccoli", name: "西蓝花", category: "veg" },
  { id: "garlic", name: "大蒜", category: "veg" },
  { id: "shrimp", name: "虾仁", category: "meat" },
  { id: "sea_bass", name: "鲈鱼", category: "meat" },
  { id: "pork_loin", name: "猪里脊", category: "meat" },
  { id: "chicken_breast", name: "鸡胸肉", category: "meat" }
];

var SCAN_TAG_SAMPLES = [
  {
    id: "sample_potato",
    ingredientId: "potato",
    title: "盒装土豆",
    rawLabel: "¥2.4 / 350g",
    priceYuan: 2.4,
    weightGrams: 350
  },
  {
    id: "sample_tomato",
    ingredientId: "tomato",
    title: "散装番茄",
    rawLabel: "¥2.5 / 500g",
    priceYuan: 2.5,
    weightGrams: 500
  },
  {
    id: "sample_pork",
    ingredientId: "pork_lean",
    title: "冷鲜瘦肉",
    rawLabel: "¥9.9 / 300g",
    priceYuan: 9.9,
    weightGrams: 300
  }
];

/*
 * 把超市价签的标价与克重折算为每斤（500g）单价
 * 参数 priceYuan 为售价（元），weightGrams 为克数
 * 返回保留 1 位小数的元/斤单价
 */
function convertTagToPricePerJin(priceYuan, weightGrams) {
  if (!Number.isFinite(weightGrams) || !Number.isFinite(priceYuan) || weightGrams <= 0 || priceYuan < 0) {
    return 0;
  }
  var perJin = (priceYuan / weightGrams) * 500;
  if (!Number.isFinite(perJin * 10)) {
    return 0;
  }
  return Math.round(perJin * 10) / 10;
}

/* 根据价签更新对应的报价和涨跌幅，找不到食材时返回空值 */
function updateMarketPrice(prices, ingredientId, newPrice) {
  var item = findMarketPriceItem(ingredientId, prices);
  if (!item) {
    return null;
  }
  var oldPrice = item.pricePerJin;
  item.pricePerJin = newPrice;
  if (oldPrice > 0) {
    var changeRate = (newPrice - oldPrice) / oldPrice;
    item.changePercent = Math.round(changeRate * 100);
  }
  item.tag = "个人报价";
  return item;
}

/* 把个人报价覆盖在公开周报之上，保留其他食材的真实来源 */
function mergePersonalPrices(rows, overrides) {
  var list = clonePlainData(rows);
  var ids = Object.keys(overrides);
  for (var index = 0; index < ids.length; index = index + 1) {
    var id = ids[index];
    var saved = overrides[id];
    var row = updateMarketPrice(list, id, saved.price);
    if (!row) {
      var extra = findMarketPriceItem(id, EXTRA_PRICE_ITEMS);
      if (extra) {
        row = clonePlainData(extra);
        row.pricePerJin = saved.price;
        row.changePercent = 0;
        row.personalOnly = true;
        list.push(row);
      }
    }
    if (row) {
      row.tag = "自录 " + saved.day;
    }
  }
  return list;
}
