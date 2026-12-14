/* 核心业务逻辑、持久化与 Vant 4 模板完整性自动化功能验证脚本 */

var fs = require("fs");
var path = require("path");
var vm = require("vm");
var verifyMotion = require("./verify_motion");
var verifyStudio = require("./verify_studio");
var verifyGeneratedRecipe = require("./verify_generated_recipe");
var verifyJournalLogic = require("./verify_journal_logic");
var verifyMarkdownLogic = require("./verify_markdown_logic");
var verifyPreferences = require("./verify_preferences");
var verifyKitchenDelta = require("./verify_kitchen_delta");

var FRONTEND_DIR = path.join(path.dirname(__dirname), "frontend");

/* 按页面顺序读取自研模块，跳过需要浏览器的第三方库和挂载入口 */
function readFrontendScripts() {
  var htmlPath = path.join(FRONTEND_DIR, "index.html");
  var html = fs.readFileSync(htmlPath, "utf-8");
  var scriptPattern = /<script [^>]*?(?:src|data-library)="([^"?]+)[^"]*"/g;
  var files = [];
  var match = scriptPattern.exec(html);
  while (match) {
    var file = match[1];
    if (!file.startsWith("libs/") && file !== "scripts/app.js") {
      files.push(file);
    }
    match = scriptPattern.exec(html);
  }
  return files;
}

/*
 * 断言条件为真，失败时抛出带中文说明的异常
 * 参数 condition 为布尔条件，message 为失败说明
 */
function assertTrue(condition, message) {
  if (!condition) {
    throw new Error("断言失败：" + message);
  }
}

/*
 * 创建内存版 localStorage 模拟对象，用于在 Node 沙箱内测试持久化逻辑
 * 返回支持 getItem/setItem 的存储对象
 */
function createMockLocalStorage() {
  var storeMap = {};

  /* 按键读取已保存的值，没有记录时与浏览器一样返回空值 */
  function getItemByKey(key) {
    if (Object.prototype.hasOwnProperty.call(storeMap, key)) {
      return storeMap[key];
    }
    return null;
  }

  /* 按照浏览器的存储规则把值转成字符串 */
  function setItemByKey(key, value) {
    storeMap[key] = String(value);
  }

  return {
    getItem: getItemByKey,
    setItem: setItemByKey
  };
}

/*
 * 在独立沙箱中按页面加载顺序执行所有数据、业务服务与插画脚本
 * 返回沙箱上下文对象
 */
function createFrontendSandbox() {
  var mockStorage = createMockLocalStorage();
  var sandbox = {
    window: {
      markdownit: require("../frontend/libs/markdown-it.min.js"),
      localStorage: mockStorage
    },
    Math: Math,
    parseInt: parseInt,
    parseFloat: parseFloat,
    isNaN: isNaN,
    String: String,
    Boolean: Boolean,
    Array: Array,
    Number: Number,
    JSON: JSON,
    console: console
  };
  vm.createContext(sandbox);

  var index = 0;
  var scripts = readFrontendScripts();
  for (index = 0; index < scripts.length; index = index + 1) {
    var relPath = scripts[index];
    var fullPath = path.join(FRONTEND_DIR, relPath);
    var sourceCode = fs.readFileSync(fullPath, "utf-8");
    vm.runInContext(sourceCode, sandbox, { filename: relPath });
  }
  var curatedRecipes = sandbox.RECIPE_CURATED_LIBRARY;
  var searchPoolRecipes = sandbox.RECIPE_SEARCH_POOL;

  assertTrue(curatedRecipes.length === 54, "第一层应包含 54 道完整做法");
  assertTrue(searchPoolRecipes.length === 387, "第二层应包含 387 道完整做法");
  assertTrue(
    Object.keys(curatedRecipes[0]).length === Object.keys(searchPoolRecipes[0]).length,
    "第一层精选库与第二层检索池应使用完全相同的字段集"
  );

  var seenIds = Object.create(null);
  var allLayers = curatedRecipes.concat(searchPoolRecipes);
  assertTrue(allLayers.length === 441, "请核对现代菜谱总量");
  for (index = 0; index < allLayers.length; index = index + 1) {
    var rec = allLayers[index];
    assertTrue(rec.sourceType !== "historical", "现代菜谱库中不应包含古籍原文");
    assertTrue(!seenIds[rec.id], "现代菜谱存在重复编号：" + rec.id);
    seenIds[rec.id] = true;
    var cover = sandbox.resolveRecipeDisplayImage(rec);
    var file = path.join(FRONTEND_DIR, cover);
    assertTrue(fs.existsSync(file), "缺少匹配的菜谱封面 " + rec.name);
    for (var step of rec.steps) {
      for (var picture of step.images || []) {
        assertTrue(fs.existsSync(path.join(FRONTEND_DIR, picture.url)), "缺少步骤图 " + rec.name);
      }
    }
    for (var photoIndex = 0; photoIndex < rec.photos.length; photoIndex = photoIndex + 1) {
      var libraryPhoto = rec.photos[photoIndex];
      var libraryPhotoPath = path.join(FRONTEND_DIR, libraryPhoto.url);
      assertTrue(fs.existsSync(libraryPhotoPath), "统一菜谱离线图片不存在：" + libraryPhoto.url);
    }
  }
  return sandbox;
}

/* 用独立的页面状态验证统一菜谱列表、跟做范围和分页，避免依赖浏览器 */
function verifyHomeView(context) {
  var home = context.createHomeView();
  var page = home.data();
  page.userTasteProfile = context.clonePlainData(context.DEFAULT_USER_TASTE_PROFILE);
  page.selectedMarketIngredientId = "";
  page.cookHistory = [];
  page.accountState = context.DEFAULT_ACCOUNT_STATE;
  page.stockIndex = {};
  page.currentServings = 2;
  page.marketPrices = context.MARKET_PRICES_LIST;
  page.recipes = [];
  page.loadedLibraries = 1;
  var library = context.createLibraryView();
  page.modernRecipes = library.computed.modernRecipes.call(page);
  page.rankedEntries = home.computed.baseRanking.call(page).entries;
  page.mealRequest = context.parseMealRequest("");
  var candidates = home.computed.homeSearchCandidates;
  var list = candidates.call(page);
  page.filteredHomeEntries = list;
  var curated = home.computed.featuredChoices.call(page);
  assertTrue(list.length === page.rankedEntries.length, "完整列表不应隐藏参考做法");
  var baseCount = context.AI_EXTENDED_RECIPE_KB.length;
  assertTrue(page.rankedEntries.length === context.RECIPE_CURATED_LIBRARY.length + baseCount, "精选范围有误");
  assertTrue(curated.length > 0, "精选应展示有文字步骤的菜谱");
  for (var entry of curated) {
    assertTrue(!entry.recipe.reviewReason && entry.recipe.steps.length, "待补菜谱混入精选");
  }
  var limit = page.homeRecipeLimit;
  home.methods.handleLoadMoreHomeRecipes.call(page);
  assertTrue(page.homeRecipeLimit === limit * 2, "加载更多应追加一页");

  home.watch.homeRecipeCategory.call(page);
  assertTrue(page.homeRecipeLimit === limit, "切换分类应重置分页");
  page.loadedLibraries = 2;
  page.modernRecipes = library.computed.modernRecipes.call(page);
  page.rankedEntries = home.computed.baseRanking.call(page).entries;
  var firstId = page.rankedEntries[0].recipe.id;
  var modern = candidates.call(page);
  var expectedCount = context.RECIPE_CURATED_LIBRARY.length + context.RECIPE_SEARCH_POOL.length;
  assertTrue(modern.length === expectedCount + baseCount, "海量菜谱应包含两个现代菜谱库");
  assertTrue(page.rankedEntries[0].recipe.id === firstId, "搜索不能改变原推荐列表");
  page.homeQuickFilter = "new";
  var latest = candidates.call(page);
  assertTrue(latest.length === 300, "新菜应能单独查看");
  for (var item of latest) {
    assertTrue(item.recipe.sourceType === "everyday" && !item.recipe.reviewReason, "新菜必须可以跟做");
  }

}

/* 验证价签修改能保留用户录入的价格，且不影响其他食材 */
function verifyMarketView(context) {
  var market = context.createMarketView();
  var page = market.data();
  var first = page.marketPrices[0];
  var secondPrice = page.marketPrices[1].pricePerJin;
  var nextPrice = first.pricePerJin * 2;
  var item = context.updateMarketPrice(page.marketPrices, first.id, nextPrice);
  assertTrue(item.changePercent === 100, "价格翻倍时涨幅应为百分之百");
  assertTrue(page.marketPrices[1].pricePerJin === secondPrice, "不应修改其他食材的价格");
  page.marketPricesEdited = true;
  var snapshot = { items: context.MARKET_PRICES_LIST, date: context.MARKET_PRICES_DATE, unit: "CNY/500g" };
  market.methods.applyMarketSnapshot.call(page, snapshot);
  assertTrue(page.marketPrices[0].pricePerJin === nextPrice, "延迟返回的行情不应覆盖用户录入的价格");
}

/* 检查购物清单的合并、库存抵扣和缺少用量的原文保留 */
function verifyShopping(context) {
  var recipe = {
    id: "first", name: "测试番茄", baseServings: 2,
    ingredients: [
      { id: "tomato", name: "番茄", grams: 200 },
      { id: "salt", name: "盐", grams: null, amountText: "少许" }
    ],
    cookMinutes: 25
  };
  var meals = [{ recipe: recipe, servings: 2 }, { recipe: recipe, servings: 3 }];
  var foodId = context.kitchenIngredientId("西红柿");
  assertTrue(foodId === "tomato", "番茄应支持西红柿这个别名");
  var stock = context.indexStock([{ id: foodId, grams: 300 }]);
  var rows = context.buildShoppingList(meals, stock);
  assertTrue(rows.length === 2 && rows[0].missing === 200, "库存只能在汇总后扣减一次");
  assertTrue(rows[1].notes.length === 2 && !rows[1].missing, "无克重食材应当逐项保留原文");
  var tasks = context.buildParallelSchedule(meals, "00:10");
  assertTrue(tasks[0].label === "前一天 23:45", "跨午夜时应提示前一天开始");
}

/* 库存按克重分配，后一天采购要考虑前一天尚未补足的份量 */
function verifyKitchenFlowLogic(context) {
  var dish = {
    id: "dish", name: "番茄", baseServings: 2, cookMinutes: 25,
    ingredients: [{ id: "tomato", name: "番茄", grams: 300, isMain: true }]
  };
  var dates = ["2026-12-31", "2027-1-1"];
  var first = { date: dates[0], recipe: dish, servings: 2 };
  var second = { date: dates[1], recipe: dish, servings: 2 };
  var meals = [first, second];
  var stock = [{ id: "tomato", name: "番茄", grams: 120 }];
  var available = context.indexStock(stock);
  var match = context.stockMatch(dish, available, 2);
  assertTrue(match.found === 1 && match.enough === 0 && match.coverage === 0.4, "部分库存不能算作备齐");
  var rows = context.shoppingForDay(meals, available, dates, dates[1]);
  assertTrue(rows[0].carry === 180 && rows[0].missing === 480, "同一份库存不能重复抵扣");
  rows = context.priceShoppingRows(rows, [{ id: "tomato", pricePerJin: 5 }]);
  assertTrue(rows[0].cost === 4.8, "买菜金额应按缺口折算");
  var updated = context.receivePurchases(stock, rows);
  assertTrue(stock[0].grams === 120 && updated[0].grams === 600, "确认前不能修改原库存");
  assertTrue(context.buildShoppingList(meals, context.indexStock(updated)).length === 0, "入库后不应重复采购");
  var usage = context.usedStock(updated, dish, 2);
  assertTrue(usage.stock[0].grams === 300 && updated[0].grams === 600, "出锅扣减要按实际人数计算");
  first.done = true;
  assertTrue(context.buildShoppingList(meals, context.indexStock(usage.stock)).length === 0, "已出锅的菜单不再参与备料");
  assertTrue(context.usedStock(stock, dish, 2).stock.length === 0, "库存不能为负");
  rows[0].missing = context.STOCK_GRAMS_LIMIT;
  assertTrue(context.receivePurchases(stock, rows) === null, "入库超限应保留原库存");
  assertTrue(context.buildParallelSchedule(meals, "25:90").length === 0, "无效时间不能生成提醒");
  var tasks = context.buildParallelSchedule(meals, "00:10", true);
  assertTrue(tasks.length === 1 && tasks[0].label === "前一天 23:45", "不应再为已做完的菜排时间");
  assertTrue(tasks[0].startsAt === new Date(2026, 11, 31, 23, 45).getTime(), "跨年提醒日期错误");
  var extra = { date: dates[1], recipe: { name: "炒蛋", cookMinutes: 10 } };
  var serial = context.buildParallelSchedule([second, extra], "18:30", true);
  assertTrue(serial[0].label === "17:55" && serial[1].label === "18:20", "一口锅应逐道倒推");
  assertTrue(context.kitchenClockLabel(-1500) === "提前 2 天 23:00", "长时间备料要显示正确的天数");
}

/* 只改变这顿饭的时间和采购意向，检查口味关闭后不会继续调整顺序 */
function verifyDinnerRanking(app) {
  var day = "2026-12-14";
  var tomato = app.findRecipeInList(app.RECIPES_DATA, "tomato_egg");
  var fish = app.findRecipeInList(app.RECIPES_DATA, "steamed_bass");
  var meal = { recipe: tomato, recipeId: tomato.id, name: tomato.name, date: day, servings: 2 };
  var preferences = { budget: 35, recent: [], servings: 2, skill: "beginner" };
  var taste = app.clonePlainData(app.DEFAULT_USER_TASTE_PROFILE);
  var entries = app.rankRecipesForUser([fish, tomato], taste, [], "", preferences);
  var page = {
    baseRanking: { entries: entries, preferences: preferences },
    currentMinute: new Date(2026, 11, 14, 18, 15).getTime() / app.MINUTE_MS,
    currentServings: 2, stockIndex: {}, marketPrices: [], handwritten: [],
    timedMeals: [], dinnerSettings: {}, userTasteProfile: taste,
    accountState: { dailyBudgetYuan: 35 }
  };
  var initial = app.dinnerContext(page, day);
  assertTrue(initial.minutes === null, "没有设置开饭时间时不要擅自限时");
  page.dinnerSettings[day] = { time: "18:30", singlePot: false };
  var limited = app.rankForDinner(page, day);
  assertTrue(limited[0].recipe.id === tomato.id && limited[1].tooLate, "只剩 15 分钟应优先短时菜");
  assertTrue(!limited[1].recommended, "时间不足的菜仍可搜到但不应标为推荐");
  page.handwritten = [{ id: "tomato", name: "番茄", grams: 300 }];
  var wanted = app.rankForDinner(page, day);
  assertTrue(wanted[0].totalScore > limited[0].totalScore, "手写主料应影响选菜");
  assertTrue(wanted[0].stockMatch.found === 0, "打算买不代表冰箱里已经有");
  page.stockIndex.tomato = 350;
  page.timedMeals = [meal];
  page.dinnerSettings[day].singlePot = true;
  var scheduled = app.dinnerContext(page, day);
  assertTrue(scheduled.minutes === 5 && scheduled.stock.tomato === 50, "一口锅要预留烹饪时间和食材");
  assertTrue(page.stockIndex.tomato === 350, "排菜不能提前扣库存");
  assertTrue(app.dinnerContext(page, "2026-12-15").minutes === null, "今天限时不影响明天");
  taste.personalized = false;
  assertTrue(app.rankForDinner(page, day) === entries, "推荐关闭后保留原始次序");
  var shopping = app.buildShoppingList([meal], {});
  var combined = app.includeHandwritten(shopping, [{ id: "tomato", name: "番茄", grams: 420 }]);
  assertTrue(combined.length === shopping.length && combined[0].missing === 420, "同一种食材不重复买");
  assertTrue(shopping[0].missing === 300, "手写清单不能修改原菜单");
}

/* 对比自然语言与普通菜名，防止不完整数据进入限时、限价结果 */
function verifySearchIntent(context) {
  var recipe = context.RECIPES_DATA[1];
  var entry = { recipe: recipe, hasPriceEstimate: true, estimatedYuan: 8 };
  var request = context.parseMealRequest("西红柿 鸡蛋 20分钟内 10元 不吃辣");
  assertTrue(context.matchesMealRequest(entry, request), "应该找到番茄炒蛋");
  entry.estimatedYuan = 11;
  assertTrue(!context.matchesMealRequest(entry, request), "不应推荐超预算菜谱");
  entry.hasPriceEstimate = false;
  assertTrue(!context.matchesMealRequest(entry, request), "价格未知时不能当作零元");
  var query = context.parseMealRequest("红烧肉");
  assertTrue(query.keyword === "红烧肉", "普通菜名搜索不应被拆散");
  var library = context.createLibraryView();
  var page = { recipes: context.RECIPES_DATA, loadedLibraries: 2 };
  var modern = library.computed.modernRecipes.call(page);
  var stock = context.indexStock([{ id: "tomato", grams: 200 }]);
  var options = { stock: stock, servings: 2, recent: [] };
  var profile = context.clonePlainData(context.DEFAULT_USER_TASTE_PROFILE);
  profile.avoidIngredientIds = ["egg"];
  var ranked = context.rankRecipesForUser(modern, profile, context.MARKET_PRICES_LIST, "", options);
  for (var index = 0; index < ranked.length; index = index + 1) {
    var current = ranked[index];
    assertTrue(!context.hasAvoidedIngredient(current.recipe, ["egg"]), "全库排序不得绕过忌口");
    if (index > 0) {
      assertTrue(ranked[index - 1].totalScore >= current.totalScore, "推荐顺序应按全库综合分排列");
    }
  }
  var days = context.buildMealDays();
  var week = context.suggestWeek(ranked, days, [], 2, 35);
  assertTrue(week.length === 7, "自动安排应补齐七天");
  for (var meal of week) {
    var chosen = context.findRecipeInList(modern, meal.recipeId);
    assertTrue(context.canRecommendRecipe(chosen), "自动菜单应排除待补菜谱");
  }
  var unchanged = context.suggestWeek(ranked, days, week, 2, 35);
  assertTrue(unchanged.length === 0, "重复规划不能覆盖已有安排");
}

/* 每个计时器按自己的结束时刻推进，已经完成的任务不会重复提醒 */
function verifyIndependentTimers(context) {
  assertTrue(context.formatClockSeconds(45) === "00:45", "短计时按分秒显示");
  assertTrue(context.formatClockSeconds(3600) === "1:00:00", "整点计时的分秒都应归零");
  assertTrue(context.formatClockSeconds(5407) === "1:30:07", "长计时应区分小时、分钟和秒");
  assertTrue(context.formatClockSeconds(43200) === "12:00:00", "泡豆过夜的计时应显示十二小时");
  var first = { status: "running", endsAt: 5000, remainingSeconds: 5 };
  var second = { status: "paused", endsAt: 5000, remainingSeconds: 3 };
  assertTrue(!context.advanceTimer(first, 2000) && first.remainingSeconds === 3, "校时结果有误");
  assertTrue(context.advanceTimer(first, 7000), "后台恢复后应立即结束超时任务");
  assertTrue(!context.advanceTimer(first, 8000), "同一任务不得重复提示");
  context.advanceTimer(second, 8000);
  assertTrue(second.remainingSeconds === 3, "暂停时继续保留剩余时间");
}

/* 检查不同计量单位和无效价签，不使用上一次的值填补缺失读数 */
function verifyTagsAndImages(context) {
  var prices = context.MARKET_PRICES_LIST;
  var tag = context.parsePriceTag("西红柿 总价 12.50 元 净重 500 g", prices);
  assertTrue(tag.ingredientId === "tomato" && tag.price === 12.5 && tag.grams === 500, "盒装价签解析失败");
  var kilo = context.parsePriceTag("青椒 7.60元/公斤", prices);
  assertTrue(kilo.grams === 1000 && kilo.price === 7.6, "每公斤单价解析失败");
  var unknown = context.parsePriceTag("未识别", prices);
  assertTrue(unknown.price === "" && unknown.grams === "", "未知重量和单价必须留空");
  var shrimp = context.findRecipeInList(context.RECIPE_CURATED_LIBRARY, "howtocook_65787a402898eee6");
  assertTrue(shrimp.ingredients[0].grams === 200, "应保留原文的大虾参考克重");
  assertTrue(shrimp.tools.includes("平底煎锅"), "平底煎锅应放在工具栏");
  var order = context.buildShoppingList([{ recipe: shrimp, servings: 1 }], {});
  for (var index = 0; index < order.length; index = index + 1) {
    assertTrue(!shrimp.tools.includes(order[index].name), "购物清单不应含厨具");
  }
  var names = Object.keys(context.PHOTO_CREDITS);
  for (var photoIndex = 0; photoIndex < names.length; photoIndex = photoIndex + 1) {
    var credit = context.PHOTO_CREDITS[names[photoIndex]];
    var fullPath = path.join(FRONTEND_DIR, credit.url);
    assertTrue(fs.existsSync(fullPath) && credit.source && credit.author && credit.license, "缺少实拍图或署名");
  }
}

/* 检查点选两端、取消和范围内等分，避免推荐偷偷偏向中间档 */
function verifyTasteRanges(context) {
  var profile = context.clonePlainData(context.DEFAULT_USER_TASTE_PROFILE);
  var match = context.computeTasteMatchScore;
  assertTrue(match(profile, { spicy: 75 }) === null, "没有口味要求时不显示百分比");
  context.applyTasteLevelSelection(profile, "spiceLevel", 1);
  context.applyTasteLevelSelection(profile, "spiceLevel", 3);
  assertTrue(profile.ranges.spiceLevel.join() === "1,3", "微辣到重辣应连成一段");
  var points = context.buildRadarDataPoints(profile, 106, 98, 64);
  assertTrue(points.length === 3, "雷达图应含微辣、中辣、重辣三个点");
  for (var spicy of [50, 62, 75, 100]) {
    assertTrue(match(profile, { spicy: spicy }) === 100, "范围内任何辣度都同样合适");
  }
  assertTrue(match(profile, { spicy: 25 }) < match(profile, { spicy: 40 }), "越远离范围扣分越多");
  assertTrue(match(profile, { savory: 90 }) === null, "缺少所选维度时，匹配分应为空");
  profile.avoidIngredientIds = ["shrimp"];
  var feedback = ["too_spicy", "too_salty"];
  var updated = context.applyCookingFeedbackToProfile(profile, context.RECIPES_DATA[0], 3, feedback);
  assertTrue(updated.spicy < profile.spicy && updated.savory < profile.savory, "能同时记录偏辣和偏咸");
  assertTrue(updated.ranges.spiceLevel.join() === "1,3", "评价后仍保留用户手动选择的范围");
  assertTrue(match(updated, { spicy: 50 }) === 100, "自评不能降低区间内档位的分数");

  /* 点两次同一档可以回到未选择状态 */
  context.applyTasteLevelSelection(profile, "spiceLevel", 1);
  context.applyTasteLevelSelection(profile, "spiceLevel", 3);
  assertTrue(context.resolveTasteLevelIndex("spiceLevel", profile) === 2, "两边各缩一档后只剩中辣");
  context.applyTasteLevelSelection(profile, "spiceLevel", 2);
  assertTrue(!profile.ranges.spiceLevel, "再次点击唯一的档位应取消选择");
  context.saveUserTasteProfile(profile);
  var restored = context.loadUserTasteProfile();
  assertTrue(context.tasteSelectionState(restored.ranges) === "empty", "重新打开不补选默认值");
  assertTrue(restored.avoidIngredientIds[0] === "shrimp", "取消口味不清除忌口");
}

/* 验证快捷搭配的连续范围以及全部喜欢时的推荐顺序 */
function verifyTastePresets(context) {
  var profile = context.clonePlainData(context.DEFAULT_USER_TASTE_PROFILE);
  profile.presetIds = ["home_classic", "spicy_wok"];
  var ranges = context.activeTasteRanges(profile);
  assertTrue(ranges.spiceLevel.join() === "1,3", "多选搭配时保留两个端点之间的档位");
  context.setTasteRange(profile, "spiceLevel", null);
  assertTrue(profile.presetIds.length === 0 && profile.ranges.saltLevel, "改动某一行时保留其他搭配结果");
  var recipes = context.RECIPES_DATA;
  var prices = context.MARKET_PRICES_LIST;
  var original = context.rankRecipesForUser(recipes, context.DEFAULT_USER_TASTE_PROFILE, prices, "");
  profile.ranges = context.allTasteRanges();
  var unrestricted = context.rankRecipesForUser(recipes, profile, prices, "");
  assertTrue(context.tasteSelectionState(profile.ranges) === "all", "所有行都选满应显示都喜欢");
  assertTrue(original.length === unrestricted.length, "全选不减少菜谱数量");
  for (var index = 0; index < original.length; index = index + 1) {
    var entry = unrestricted[index];
    assertTrue(entry.tasteMatch === null, "选择都喜欢时，匹配分应为空");
    assertTrue(entry.recipe.id === original[index].recipe.id, "全选和未选的推荐顺序应相同");
    assertTrue(entry.totalScore === original[index].totalScore, "全选和未选的得分应相同");
  }
}

/* 逐道确认调料分配和整菜总量一致，避免把同一份调料重复加两次 */
function verifyStepPortions(context) {
  var recipes = context.RECIPES_DATA.concat(context.AI_EXTENDED_RECIPE_KB);
  var cooking = context.createCookingView();
  for (var dish of recipes) {
    var totals = {};
    for (var step of dish.steps) {
      var page = { activeRecipe: dish, currentServings: 4, activeStep: step };
      var portions = cooking.computed.stepAdditions.call(page);
      assertTrue(portions.length === Object.keys(step.addGrams).length, dish.name + "含未列出的调料");
      for (var portion of portions) {
        assertTrue(portion.grams > 0, dish.name + "用量须大于零");
        var amount = totals[portion.id] || 0;
        totals[portion.id] = amount + portion.grams;
      }
    }
    for (var item of dish.ingredients) {
      assertTrue(totals[item.id] === item.grams * 2, dish.name + "分次用量不符 " + item.name);
    }
    for (var servings of [1, 2, 4, 12]) {
      verifyGuideAmounts(context, cooking.computed, dish, servings);
    }
  }

  var tomato = context.findRecipeInList(recipes, "tomato_egg");
  var form = context.createEditorFormFromRecipe(tomato);
  form.name = "我的番茄炒蛋";
  var renamed = context.normalizeRecipeEditorForm(form);
  assertTrue(renamed.data.steps[0].addGrams.salt === 1, "改名后仍需保存分次用量");
  form.steps[0].action = "番茄切片，鸡蛋打散";
  var changed = context.normalizeRecipeEditorForm(form);
  assertTrue(!changed.data.steps[0].addGrams, "修改配方后应清掉原来的调料分配");
}

/* 逐一核对家用版的正文、量具、备料合计和动作片名 */
function verifyBeginnerGuides(context) {
  var library = context.RECIPE_CURATED_LIBRARY.concat(context.RECIPE_SEARCH_POOL);
  var cooking = context.createCookingView().computed;
  var count = 0;
  var steps = 0;
  for (var dish of library) {
    assertTrue(context.canRecommendRecipe(dish), "菜谱缺少完整做法 " + dish.name);
    count = count + 1;
    assertTrue(dish.baseServings === 2 && dish.cookMinutes > 0, "家用版缺少基准份量或时间 " + dish.name);
    var seconds = 0;
    for (var step of dish.steps) {
      steps = steps + 1;
      seconds = seconds + step.timerSeconds;
      assertTrue(step.title && step.heat && step.action, dish.name + "步骤字段缺失");
      var clips = context.buildCookingSequence(step);
      assertTrue(clips.length === step.clips.length && clips.length > 0, dish.name + "动作示范不完整");
      for (var clip of clips) {
        assertTrue(Boolean(context.MOTION_GUIDES[clip.name]), "缺少演示片 " + clip.name);
      }
    }
    assertTrue(seconds <= dish.cookMinutes * 60, dish.name + "计时合计超过总时长");
    for (var servings of [1, 2, 3, 4, 12]) {
      verifyGuideAmounts(context, cooking, dish, servings);
    }
  }
  for (var featured of context.RECIPES_DATA.concat(context.AI_EXTENDED_RECIPE_KB)) {
    for (var size of [1, 2, 3, 4, 12]) {
      verifyGuideAmounts(context, cooking, featured, size);
    }
  }
  assertTrue(count === 441, "请逐一检查 441 道两人份家用菜谱");
  console.log("家用版菜谱", count, "核对步骤", steps);
}

/* 用当前人数逐字核对每次投放，并确认所有原料都进入了步骤 */
function verifyGuideAmounts(context, cooking, dish, servings) {
  var totals = {};
  var state = { activeRecipe: dish, currentServings: servings };
  for (var step of dish.steps) {
    state.activeStep = step;
    state.stepAdditions = cooking.stepAdditions.call(state);
    var text = cooking.stepInstructions.call(state);
    for (var food of state.stepAdditions) {
      var label = food.name + " " + food.grams + " 克";
      assertTrue(text.includes(label), dish.name + "正文用量不符 " + label);
      var previous = totals[food.id] || 0;
      totals[food.id] = previous + food.grams;
    }
  }
  var recipeFoods = context.getMeasuredRecipeIngredients(dish, servings);
  for (var item of recipeFoods) {
    var gap = Math.abs(totals[item.id] - item.grams);
    assertTrue(gap < 0.001, dish.name + "食材总量不符 " + item.name);
  }
}

/* 用旧版收藏的副本验证待补做法不会混入菜单，正式数据必须完整 */
function verifyRecipeReview(context) {
  var entries = context.buildRecipeSearchCatalog().items;
  for (var entry of entries) {
    assertTrue(context.canRecommendRecipe(entry.recipe), "相似菜谱候选含待补做法");
  }
  var example = context.clonePlainData(context.RECIPE_SEARCH_POOL[0]);
  example.reviewReason = "食盐的使用步骤待补充";
  assertTrue(!context.canRecommendRecipe(example), "不能推荐漏写调料的旧做法");
  var blocked = [{ recipe: example, totalScore: 999 }];
  var choice = context.chooseDinner(blocked, new Set(), {}, 35);
  assertTrue(choice === null, "待补的高分菜也不能入选自动菜单");
  var saved = context.filterHomeRecipeEntries(blocked, "", "all", [example.id], "全部", "saved");
  assertTrue(saved.length === 1, "此前收藏的待补菜谱仍可查看");
  var noodles = entries.find(isScallionNoodles);
  assertTrue(noodles.recipe.cookMinutes === 25, "葱油拌面的家用版总时长应包含熬葱油和煮面");
  var oil = context.findRecipeInList(noodles.recipe.ingredients, "cooking_oil");
  assertTrue(oil.grams === 30, "葱油拌面按本餐用油，不能把整批油都倒进面里");
}

/* 按菜名定位带有明确用油量的导入样例 */
function isScallionNoodles(entry) {
  return entry.recipe.name === "葱油拌面";
}

/* 运行原有业务检查和页面模块回归测试 */
function runAllVerifications() {
  var ctx = createFrontendSandbox();
  verifyKitchenDelta(ctx);
  verifyPreferences(ctx);
  verifyStudio(ctx, verifyGuideAmounts);
  verifyGeneratedRecipe(ctx);
  verifyHomeView(ctx);
  verifyJournalLogic(ctx);
  verifyMarkdownLogic(ctx);
  verifyMarketView(ctx);
  verifyShopping(ctx);
  verifyKitchenFlowLogic(ctx);
  verifyDinnerRanking(ctx);
  verifySearchIntent(ctx);
  verifyIndependentTimers(ctx);
  verifyTagsAndImages(ctx);
  verifyMotion(ctx);
  verifyStepPortions(ctx);
  verifyRecipeReview(ctx);
  verifyBeginnerGuides(ctx);
  console.log("KITCHEN_TESTS_PASSED: shopping, search, ranking, planning, timers, OCR and photos");

  /* 1. 检查菜品图片与离线 Vant 4 运行时文件 */
  var recipeIndex = 0;
  for (recipeIndex = 0; recipeIndex < ctx.RECIPES_DATA.length; recipeIndex = recipeIndex + 1) {
    var recipeItem = ctx.RECIPES_DATA[recipeIndex];
    var imgFullPath = path.join(FRONTEND_DIR, recipeItem.image);
    assertTrue(fs.existsSync(imgFullPath), "菜品图片不存在：" + recipeItem.image);
  }
  assertTrue(fs.existsSync(path.join(FRONTEND_DIR, "libs/vue.global.prod.js")), "缺少离线 Vue 3 运行时");
  assertTrue(fs.existsSync(path.join(FRONTEND_DIR, "libs/vant.min.js")), "缺少离线 Vant 4 脚本");
  assertTrue(fs.existsSync(path.join(FRONTEND_DIR, "libs/vant.min.css")), "缺少离线 Vant 4 样式");

  /* 2. 验证 5g 食盐换算、1-12 人份自由缩放及拍价签折算元/斤公式 */
  var saltTestItem = { id: "salt", name: "食盐", grams: 5, isMain: false };
  var measuredTwoServings = ctx.buildMeasuredIngredient(saltTestItem, 2);
  assertTrue(measuredTwoServings.countText === "1", "5g 盐应换算为 1 调料平勺");
  assertTrue(measuredTwoServings.summaryText === "约 1 调料平勺", "盐实物换算文案不匹配");

  var measuredOneServing = ctx.buildMeasuredIngredient(saltTestItem, 1);
  assertTrue(measuredOneServing.grams === 2.5, "1人份盐克数应缩放到 2.5g");

  var measuredSixServings = ctx.buildMeasuredIngredient(saltTestItem, 6);
  assertTrue(measuredSixServings.grams === 15, "6人份盐克数应缩放到 15g");
  assertTrue(measuredSixServings.countText === "3", "15g 盐应换算为 3 调料平勺");

  assertTrue(ctx.convertTagToPricePerJin(9.9, 300) === 16.5, "9.9元/300g 应折算为 16.5元/斤");

  /* 3. 验证基于成分表的营养素累加与供能占比和为 100% */
  var bassRecipe = ctx.RECIPES_DATA[0];
  var bassNutrition = ctx.calculateRecipeNutrition(bassRecipe, 2);
  var percentTotal =
    bassNutrition.proteinPercent + bassNutrition.carbsPercent + bassNutrition.fatPercent;
  assertTrue(bassNutrition.totalKcal > 400, "清蒸鲈鱼总热量计算偏低");
  assertTrue(bassNutrition.proteinGrams > 80, "清蒸鲈鱼蛋白质总量计算异常");
  assertTrue(percentTotal === 100, "三大营养素百分比之和必须为 100");

  /* 4. 验证口味推荐排序、首页搜索筛选、菜谱表单校验与推荐亮点标签 */
  var rankedAll = ctx.rankRecipesForUser(
    ctx.RECIPES_DATA,
    ctx.DEFAULT_USER_TASTE_PROFILE,
    ctx.MARKET_PRICES_LIST,
    ""
  );
  assertTrue(rankedAll.length === 4, "无忌口时应返回全部 4 道菜");
  var highlightTags = ctx.buildMatchHighlightTags(rankedAll[0]);
  assertTrue(highlightTags.length >= 1, "推荐亮点标签不应为空");

  var filteredBass = ctx.filterHomeRecipeEntries(rankedAll, "鲈鱼", "all", ["steamed_bass"]);
  assertTrue(filteredBass.length === 1 && filteredBass[0].recipe.id === "steamed_bass", "搜索鲈鱼应准确命中清蒸鲈鱼");

  var blankForm = ctx.createBlankEditorForm();
  blankForm.name = "家常香辣鸡丁";
  blankForm.flavorTagsText = "香辣 锅气";
  assertTrue(!ctx.normalizeRecipeEditorForm(blankForm).valid, "空白菜谱应提示填写食材");
  blankForm.ingredients[0].name = "鸡肉";
  blankForm.steps[0].action = "鸡肉切丁，入锅炒熟";
  var normalizedForm = ctx.normalizeRecipeEditorForm(blankForm);
  assertTrue(normalizedForm.valid && normalizedForm.data.tasteVector.spicy >= 80, "菜谱表单规范化与风味推断异常");

  var radarAxes = ctx.buildRadarAxisLines(106, 98, 64);
  assertTrue(radarAxes.length === 5, "五维雷达轴线数量应为 5 条");

  /* 5. 验证通俗口味分档与五维雷达 1 对 1 对齐、满档到顶点及做完自评闭环 */
  assertTrue(
    ctx.TASTE_LEVEL_GROUPS.length === ctx.TASTE_DIMENSIONS.length,
    "口味分档数量必须与五维雷达维度数量保持一致"
  );

  var maxProfile = ctx.clonePlainData(ctx.DEFAULT_USER_TASTE_PROFILE);
  var groupIdx = 0;
  for (groupIdx = 0; groupIdx < ctx.TASTE_LEVEL_GROUPS.length; groupIdx = groupIdx + 1) {
    var levelGroup = ctx.TASTE_LEVEL_GROUPS[groupIdx];
    ctx.applyTasteLevelSelection(maxProfile, levelGroup.key, levelGroup.options.length - 1);
  }
  var maxPolygonPoints = ctx.buildRadarPolygonPoints(maxProfile, 106, 98, 64);
  var outerGridPoints = ctx.buildRadarGridPoints(1, 106, 98, 64);
  assertTrue(
    maxPolygonPoints === outerGridPoints,
    "全部五项指标选满后应精准到达雷达图最外圈顶点"
  );

  var minProfile = ctx.clonePlainData(ctx.DEFAULT_USER_TASTE_PROFILE);
  for (groupIdx = 0; groupIdx < ctx.TASTE_LEVEL_GROUPS.length; groupIdx = groupIdx + 1) {
    var minGroup = ctx.TASTE_LEVEL_GROUPS[groupIdx];
    ctx.applyTasteLevelSelection(minProfile, minGroup.key, 0);
  }
  var minPolygonPoints = ctx.buildRadarPolygonPoints(minProfile, 106, 98, 64);
  var innerGridPoints = ctx.buildRadarGridPoints(0.25, 106, 98, 64);
  assertTrue(
    minPolygonPoints === innerGridPoints,
    "全部五项指标选最小时应形成与内圈正五边形重合的对称五边形"
  );

  /* 验证旧版 localStorage 残留的 90-95 满档分值能自动升满到 100 */
  ctx.window.localStorage.setItem(
    ctx.STORAGE_KEYS.profile,
    JSON.stringify({
      savory: 94,
      spicy: 94,
      sweetSour: 90,
      light: 90,
      wokAroma: 95,
      preferredMaxDifficulty: 2,
      avoidIngredientIds: []
    })
  );
  var migratedProfile = ctx.loadUserTasteProfile();
  assertTrue(
    ctx.buildRadarPolygonPoints(migratedProfile, 106, 98, 64) === outerGridPoints,
    "旧版缓存满档分值应自动迁移到 100 并顶到雷达外框"
  );

  var profileCopy = ctx.clonePlainData(ctx.DEFAULT_USER_TASTE_PROFILE);
  ctx.applyTasteLevelSelection(profileCopy, "spiceLevel", 3);
  assertTrue(ctx.resolveTasteLevelIndex("spiceLevel", profileCopy) === 3, "重辣档位选中后反推下标应为 3");

  var radarPoints = ctx.buildRadarPolygonPoints(profileCopy, 106, 98, 64);
  assertTrue(radarPoints === "", "只选择一项时不替其他维度生成顶点");
  assertTrue(maxPolygonPoints.split(" ").length === 5, "五维雷达多边形必须输出 5 个顶点坐标");

  var summaryText = ctx.buildTasteSummaryText(profileCopy);
  assertTrue(summaryText.indexOf("重辣") >= 0, "自然语言口味总结应包含当前档位");

  var updatedProfile = ctx.applyCookingFeedbackToProfile(
    ctx.DEFAULT_USER_TASTE_PROFILE,
    bassRecipe,
    5,
    "too_salty"
  );
  assertTrue(updatedProfile.light > ctx.DEFAULT_USER_TASTE_PROFILE.light, "偏咸反馈后清淡偏好应升高");

  verifyTasteRanges(ctx);
  verifyTastePresets(ctx);

  /* 6. 验证菜谱增删改与账号配置的本地持久化存取 */
  var customList = ctx.loadUserRecipesList();
  assertTrue(customList.length === 4, "首次加载应返回 4 道默认菜谱");
  customList.unshift({
    id: "custom_demo_1",
    name: "私房红烧肉",
    isCustom: true
  });
  ctx.saveUserRecipesList(customList);
  var reloadedRecipes = ctx.loadUserRecipesList();
  assertTrue(reloadedRecipes.length === 5 && reloadedRecipes[0].id === "custom_demo_1", "新增菜谱持久化失败");

  var username = ctx.normalizeUsername("  烧饭ＡＢＣ  ");
  assertTrue(username === "烧饭abc", "全角和大写字母使用同一个账号");
  var identity = ctx.accountId(username);
  var profileInfo = ctx.publicAccount({ email: identity, user_metadata: { nickname: "小葱" } });
  assertTrue(profileInfo.username === username && profileInfo.nickname === "小葱", "用户名和昵称可以不同");
  var expired = ctx.accountError({ code: "session_not_found" });
  assertTrue(expired.status === 401, "已失效的会话需要重新登录");

  var account = ctx.loadUserAccountState();
  account.isLoggedIn = true;
  account.nickname = "小灶掌勺";
  account.phone = "13900001111";
  account.username = "test_user";
  account.defaultServings = 4;
  ctx.saveUserAccountState(account);
  var reloadedAccount = ctx.loadUserAccountState();
  assertTrue(reloadedAccount.defaultServings === 4, "厨房人数应保留在设备上");
  var local = ctx.readStoredJson(ctx.STORAGE_KEYS.account);
  assertTrue(!("phone" in local) && !("username" in local) && !("isLoggedIn" in local), "本机偏好不能持久化登录凭证");
  assertTrue(local.nickname !== account.nickname && !reloadedAccount.isLoggedIn, "登录身份由服务器确认");
  ctx.writeStoredJson(ctx.STORAGE_KEYS.account, account);
  var migrated = ctx.loadUserAccountState();
  assertTrue(!migrated.isLoggedIn && !migrated.username && !migrated.phone, "旧版登录标记不能恢复为有效会话");
  assertTrue(migrated.defaultServings === 4, "清除旧身份时应保留厨房偏好");
  assertTrue(migrated.nickname === account.nickname, "旧版昵称保留为访客资料");

  /* 7. 验证定制 SVG 插画与 Vant 4 主页模板关键节点完整 */
  var splashSvg = ctx.renderPotSteamSplashSvg();
  assertTrue(splashSvg.indexOf("splash-pot-lid") >= 0, "砂锅揭盖开屏 SVG 缺少锅盖动画组");
  var utensilSvg = ctx.renderUtensilIllustration("teaspoon", 0.8);
  assertTrue(utensilSvg.indexOf("<svg") >= 0, "实物量具插画 SVG 输出异常");

  var indexHtml = fs.readFileSync(path.join(FRONTEND_DIR, "index.html"), "utf-8");
  assertTrue(indexHtml.indexOf("van-circle") >= 0, "index.html 缺少 Vant 环形契合度组件");
  assertTrue(indexHtml.indexOf("van-stepper") >= 0, "index.html 缺少 Vant 自由人数步进器");
  assertTrue(indexHtml.indexOf("van-swipe-cell") >= 0, "index.html 缺少 Vant 菜谱左滑编辑/删除组件");
  assertTrue(indexHtml.indexOf("van-rate") >= 0, "index.html 缺少 Vant 星级自评组件");
  assertTrue(indexHtml.indexOf("radarPolygonPoints") >= 0, "index.html 缺少五维风味雷达图绑定");
  assertTrue(indexHtml.indexOf("handleClearAllAvoidances") >= 0, "index.html 缺少一键清空忌口入口");
  assertTrue(indexHtml.indexOf("handleRunAiRecipeResolve") >= 0, "index.html 缺少 AI 识菜搜谱入口");
  assertTrue(indexHtml.indexOf("<select") < 0, "选择框应使用 Vant 组件");
  assertTrue(indexHtml.indexOf("handleAiGenerateDishCover") >= 0, "index.html 缺少 AI 生成菜品配图按钮");
  assertTrue(indexHtml.indexOf("visibleHomeEntries") >= 0, "index.html 首页列表应使用分页后的 visibleHomeEntries");
  assertTrue(indexHtml.indexOf("recipe_libraries.js") < 0, "发现旧版菜谱入口 recipe_libraries.js");

  /* 8. 验证菜名和食材搜索、配图以及做法草稿生成 */
  var aiCoverUrl = ctx.selectCoverImageForDraft("黑椒芝士焗红薯", "焦香 微甜", [{ name: "红薯" }]);
  assertTrue(aiCoverUrl.indexOf("assets/images/covers/cover_") === 0, "草稿自动配图应返回暖意宣纸水彩封面路径");
  var aliasHit = ctx.resolveRecipeWithAiPipeline("西红柿炒蛋", "", ctx.RECIPES_DATA);
  assertTrue(aliasHit.ok && aliasHit.matchSource === "catalog_search" && aliasHit.recognizedName === "番茄炒蛋【鲜汁版】", "别名识菜应命中鲜汁番茄炒蛋");

  for (var title of ["快手西红柿炒鸡蛋", "番茄炒蛋【快手版】"]) {
    var quick = ctx.resolveRecipeWithAiPipeline(title, "", ctx.RECIPES_DATA);
    assertTrue(quick.recognizedName === "番茄炒蛋【快手版】", "指定的番茄炒蛋版本不应被通用别名覆盖");
  }

  var kbHit = ctx.resolveRecipeWithAiPipeline("酸辣土豆丝", "", ctx.RECIPES_DATA);
  assertTrue(kbHit.ok && kbHit.matchSource === "catalog_search" && kbHit.recipeDraft.steps.length >= 3, "扩充菜谱库应命中酸辣土豆丝");

  var matHit = ctx.resolveRecipeWithAiPipeline("", "可乐 鸡翅 生姜", ctx.RECIPES_DATA);
  assertTrue(matHit.ok && matHit.matchSource === "catalog_search" && matHit.recognizedName === "可乐鸡翅", "仅输入材料应识别出可乐鸡翅");

  var fallbackRes = ctx.resolveRecipeWithAiPipeline("星辰薄荷焗龙果", "红心火龙果, 新鲜薄荷叶", ctx.RECIPES_DATA);
  assertTrue(
    fallbackRes.ok &&
    fallbackRes.matchSource === "ai_fallback_synthesis" &&
    fallbackRes.recipeDraft.ingredients[0].name === "红心火龙果" &&
    fallbackRes.recipeDraft.steps.length >= 3,
    "新菜的做法草稿应采用匹配的技法并保留用户食材"
  );

  var customForm = ctx.createEditorFormFromAiDraft(fallbackRes.recipeDraft, "");
  assertTrue(!ctx.normalizeRecipeEditorForm(customForm).valid, "草稿需要补充具体步骤");
  customForm.steps[0].action = "火龙果去皮切块";
  customForm.steps[1].action = "用烤箱烤到表面微干";
  customForm.steps[2].action = "装盘后撒薄荷叶";
  var customNormalized = ctx.normalizeRecipeEditorForm(customForm);
  assertTrue(
    customNormalized.valid &&
    customNormalized.data.ingredients[0].name === "红心火龙果" &&
    customNormalized.data.image.indexOf("assets/images/covers/cover_") === 0,
    "自定义材料名称在编辑器表单校验后应完整保留且空图应自动匹配水彩封面"
  );

  /* 9. 核对相似菜谱保留自定义菜名和教程，旧菜谱和无匹配草稿仍可使用 */
  var similarHit = ctx.resolveRecipeWithAiPipeline("黑椒可乐焖鸡翅", "鸡翅 可乐 黑胡椒", ctx.RECIPES_DATA);
  assertTrue(similarHit.recipeDraft.name === "黑椒可乐焖鸡翅", "参考做法不应覆盖自定义菜名");
  assertTrue(similarHit.recipeDraft.guideKey === "cola_wings", "黑椒可乐焖鸡翅应匹配可乐鸡翅视频");
  var similarForm = ctx.createEditorFormFromAiDraft(similarHit.recipeDraft, "");
  var similarNormalized = ctx.normalizeRecipeEditorForm(similarForm);
  var savedRecipe = similarNormalized.data;
  savedRecipe.id = "custom_video_example";
  ctx.saveUserRecipesList([savedRecipe]);
  var restoredRecipe = ctx.loadUserRecipesList()[0];
  assertTrue(ctx.findRecipeGuide(restoredRecipe).videoId === "BV1B7VXzZETw", "重新加载后应保留视频");
  assertTrue(ctx.createEditorFormFromRecipe(restoredRecipe).guideKey === "cola_wings", "编辑旧私房菜时应保留视频");
  assertTrue(ctx.findRecipeGuide(customNormalized.data) === null, "无匹配草稿不应附上无关素材");
  var bassGuide = ctx.findRecipeGuide(ctx.RECIPES_DATA[0]);
  for (var pictureIndex = 0; pictureIndex < bassGuide.images.length; pictureIndex = pictureIndex + 1) {
    var picture = bassGuide.images[pictureIndex];
    assertTrue(fs.existsSync(path.join(FRONTEND_DIR, picture.url)), "缺少可离线使用的蒸鱼做法图片");
  }

  /* 10. 验证成分表精确扩容、忌口大类映射、无克重安全展示、视频索引与双层 AI 全库检索 */
  assertTrue(Object.keys(ctx.NUTRITION_PER_100G).length >= 160, "食物成分表应扩容至 160 种以上常用食材");
  assertTrue(ctx.NUTRITION_PER_100G.tomato.kcal === 15 && Boolean(ctx.NUTRITION_PER_100G.pork_belly.foodCode), "成分表应保留原值并携带 foodCode 溯源");

  var bellyTestRecipe = {
    id: "test_belly",
    name: "试做红烧肉",
    ingredients: [{ id: "pork_belly", avoidGroup: "pork_loin", name: "五花肉", grams: 300, isMain: true }]
  };
  assertTrue(ctx.hasAvoidedIngredient(bellyTestRecipe, ["pork_loin"]) === true, "忌口猪肉类应精准拦截五花肉");
  assertTrue(ctx.resolveIngredientIdByName("五花肉", 1) === "pork_belly", "五花肉应匹配食材编号 pork_belly");

  var noGramsMeasured = ctx.buildMeasuredIngredient({ id: "garlic", name: "大蒜", grams: null, amountText: "3 瓣", isMain: false }, 2);
  assertTrue(noGramsMeasured.hasExactGrams === false && noGramsMeasured.summaryText === "3 瓣" && noGramsMeasured.grams === null, "无精确克重食材应原样展示原文用量且不出 NaN");

  var yunRecipe = null;
  for (var searchIdx = 0; searchIdx < ctx.RECIPE_SEARCH_POOL.length; searchIdx = searchIdx + 1) {
    if (ctx.RECIPE_SEARCH_POOL[searchIdx].sourceType === "yunyoujun" && ctx.RECIPE_SEARCH_POOL[searchIdx].videoId) {
      yunRecipe = ctx.RECIPE_SEARCH_POOL[searchIdx];
      break;
    }
  }
  assertTrue(yunRecipe !== null && ctx.findRecipeGuide(yunRecipe).videoId === yunRecipe.videoId, "食用手册视频菜谱应自动生成可播放参考指引");

  var videoList = ctx.filterHomeRecipeEntries(rankedAll, "", "all", [], "视频教程");
  assertTrue(videoList.length > 0, "有文字步骤的菜仍应支持视频筛选");
  for (var item of videoList) {
    assertTrue(ctx.canRecommendRecipe(item.recipe), "视频索引不能代替文字做法");
  }
  var xcfSampleName = ctx.RECIPE_SEARCH_POOL[0].name;
  var xcfAiHit = ctx.resolveRecipeWithAiPipeline(xcfSampleName, "", ctx.RECIPES_DATA);
  assertTrue(xcfAiHit.ok && xcfAiHit.matchSource === "catalog_search" && xcfAiHit.recognizedName === xcfSampleName, "AI 搜谱应能直接命中第二层下厨房精选菜谱");

  /* 11. 验证 10 类暖意宣纸水彩封面存在且缺图菜谱可按分类精准匹配封面，同时保留实拍图优先 */
  var coverKeys = Object.keys(ctx.CATEGORY_FALLBACK_COVERS);
  assertTrue(coverKeys.length === 10, "应内置 10 套宣纸水彩品类封面");
  for (var coverIdx = 0; coverIdx < coverKeys.length; coverIdx = coverIdx + 1) {
    var coverRelPath = ctx.CATEGORY_FALLBACK_COVERS[coverKeys[coverIdx]];
    assertTrue(fs.existsSync(path.join(FRONTEND_DIR, coverRelPath)), "缺少水彩品类封面文件：" + coverRelPath);
  }

  for (var artwork of ctx.DISH_COVERS) {
    var asset = ctx.DISH_COVER_ROOT + artwork.key + ".webp";
    assertTrue(fs.existsSync(path.join(FRONTEND_DIR, asset)), "缺少菜品插画 " + asset);
  }
  var examples = {
    "西芹炒虾仁": "shrimp", "虾仁蒸蛋": "custard", "虾仁炒饭": "fried_rice",
    "菠菜豆腐汤": "tofu_soup", "清蒸龙利鱼": "fillet", "番茄蛋汤": "tomato_soup"
  };
  for (var dishName of Object.keys(examples)) {
    var illustration = ctx.selectCategoryFallbackCover({ name: dishName });
    assertTrue(illustration === ctx.DISH_COVER_ROOT + examples[dishName] + ".webp", dishName + " 配图不符");
  }

  /* 按菜名找到用于验证封面的精选菜谱，未收录时返回空值 */
  function findCuratedByName(targetName) {
    var recipes = ctx.RECIPE_CURATED_LIBRARY;
    for (var index = 0; index < recipes.length; index = index + 1) {
      if (recipes[index].name === targetName) {
        return recipes[index];
      }
    }
    return null;
  }
  assertTrue(
    ctx.resolveRecipeDisplayImage(findCuratedByName("回锅肉【青椒版】")) === "assets/images/covers/cover_dish_twice_cooked_pork.webp",
    "回锅肉应匹配薄肉片和蒜苗的插画"
  );
  assertTrue(
    ctx.resolveRecipeDisplayImage(findCuratedByName("水煮鱼")) === "assets/images/covers/cover_seafood.webp",
    "缺图水产菜应匹配清蒸鲜鱼水彩封面"
  );
  assertTrue(
    ctx.resolveRecipeDisplayImage(findCuratedByName("小米粥")) === "assets/images/covers/cover_dish_porridge.webp",
    "粥类使用粥碗插画"
  );
  assertTrue(
    ctx.resolveRecipeDisplayImage(findCuratedByName("奥利奥冰淇淋")) === "assets/images/covers/cover_dessert_bake.webp",
    "缺图甜点应匹配烘焙甜点水彩封面"
  );
  assertTrue(
    ctx.resolveRecipeDisplayImage(findCuratedByName("上汤娃娃菜")) === "assets/images/covers/cover_vegetable.webp",
    "缺图素菜应匹配鲜蔬瓷盘水彩封面"
  );
  assertTrue(
    ctx.resolveRecipeDisplayImage(ctx.RECIPES_DATA[0]) === "assets/images/steamed_bass.jpg",
    "已有实拍封面的菜品应继续优先保留实拍图"
  );
  assertTrue(
    ctx.RECIPES_DATA[3].image === "assets/images/covers/cover_dish_pork_strips.webp",
    "青椒肉丝应使用肉丝插画"
  );

  /* 验证本地缓存遗留的 spicy_pork.svg 与旧版 SVG DataURL 会自动迁移为水彩封面 */
  ctx.window.localStorage.setItem(
    ctx.STORAGE_KEYS.recipes,
    JSON.stringify([
      {
        id: "spicy_pork",
        name: "锅气青椒肉丝",
        image: "assets/images/spicy_pork.svg",
        flavorTags: ["香辣", "锅气"]
      },
      {
        id: "legacy_svg_dish",
        name: "家常老鸭汤",
        image: "data:image/svg+xml;charset=UTF-8,%3Csvg%3E%3C/svg%3E",
        flavorTags: ["鲜香"]
      }
    ])
  );
  var migratedRecipeList = ctx.loadUserRecipesList();
  assertTrue(
    migratedRecipeList[0].image === "assets/images/covers/cover_dish_pork_strips.webp" &&
    migratedRecipeList[1].image === "assets/images/covers/cover_soup_pot.webp",
    "本地缓存中的旧版 SVG 默认封面应自动升级为对应品类水彩封面"
  );

  /* 12. 验证口味并入我的、设置齿轮子页、地区离线坐标匹配与匿名统计脱敏过滤 */
  assertTrue(indexHtml.indexOf("activeTab === 'profile'") >= 0, "index.html 应包含「我的」主页面");
  assertTrue(indexHtml.indexOf('name="profile"') >= 0, "底部导航栏应保留「我的」入口");
  assertTrue(indexHtml.indexOf('name="taste"') < 0, "口味设置应位于「我的」页");
  assertTrue(indexHtml.indexOf("profile-main-view") >= 0, "我的页面应包含主视图容器");
  assertTrue(indexHtml.indexOf("profileSubPage === 'settings'") >= 0, "我的页面应包含设置子页容器");
  assertTrue(indexHtml.indexOf("setting-o") >= 0, "应提供设置齿轮图标入口");
  assertTrue(indexHtml.includes("profile-sheet") && indexHtml.includes("settings-menu"), "齿轮应打开设置弹窗");

  var bjMatch = ctx.findNearestChinaRegion(39.90, 116.40);
  var gzMatch = ctx.findNearestChinaRegion(23.13, 113.26);
  var cdMatch = ctx.findNearestChinaRegion(30.67, 104.06);
  assertTrue(bjMatch.city === "北京市", "北京坐标应匹配到北京市");
  assertTrue(gzMatch.province === "广东省" && gzMatch.city === "广州市", "广州坐标应匹配到广东省广州市");
  assertTrue(cdMatch.province === "四川省" && cdMatch.city === "成都市", "成都坐标应匹配到四川省成都市");

  var legacyUpgraded = ctx.normalizeUserAccountState({
    isLoggedIn: true,
    nickname: "老灶友",
    phone: "13900001111",
    defaultServings: 4,
    dailyBudgetYuan: 50
  });
  assertTrue(
    legacyUpgraded.regionProvince === "北京市" &&
    legacyUpgraded.householdType === "couple" &&
    legacyUpgraded.allowAnonymousStats === true &&
    legacyUpgraded.defaultServings === 4,
    "旧版账号缓存应自动补全地区与统计字段"
  );

  legacyUpgraded.regionProvince = "广东省";
  legacyUpgraded.regionCity = "广州市";
  legacyUpgraded.regionCode = "440100";
  legacyUpgraded.ageGroup = "25_34";
  legacyUpgraded.dietaryGoal = "fat_loss";
  var statsEnabled = ctx.buildUserStatsProfilePayload(
    legacyUpgraded,
    ctx.DEFAULT_USER_TASTE_PROFILE,
    { savedCount: 3, customRecipeCount: 1, cookHistoryCount: 2 }
  );
  assertTrue(
    statsEnabled.enabled === true &&
    statsEnabled.regionCity === "广州市" &&
    statsEnabled.ageGroup === "25_34" &&
    statsEnabled.dietaryGoal === "fat_loss" &&
    statsEnabled.phone === undefined &&
    statsEnabled.nickname === undefined,
    "匿名统计负载应保留地区与人群维度并剔除手机号与昵称"
  );

  legacyUpgraded.allowAnonymousStats = false;
  var statsDisabled = ctx.buildUserStatsProfilePayload(legacyUpgraded, ctx.DEFAULT_USER_TASTE_PROFILE, {});
  assertTrue(
    statsDisabled.enabled === false && statsDisabled.regionCity === "",
    "关闭匿名统计授权后不应输出统计维度"
  );

  /* 同一份表单既能更新原菜谱，也能生成私房菜，不应覆盖原有编号或口味 */
  var savedRecipe = ctx.clonePlainData(bassRecipe);
  var originalTaste = savedRecipe.tasteVector;
  var updateForm = ctx.createEditorFormFromRecipe(savedRecipe);
  updateForm.name = "测试清蒸鲈鱼";
  var checkedForm = ctx.normalizeRecipeEditorForm(updateForm);
  assertTrue(checkedForm.valid, "修改菜名后表单应能通过校验");
  ctx.applyRecipeFields(savedRecipe, checkedForm.data);
  assertTrue(savedRecipe.name === updateForm.name, "修改的菜名没有保存");
  assertTrue(savedRecipe.id === bassRecipe.id, "编辑时不应更换菜谱编号");
  assertTrue(savedRecipe.tasteVector === originalTaste, "编辑时不应覆盖原有口味向量");
  var missingNutrition = ctx.calculateRecipeNutrition(null, 2);
  assertTrue(!missingNutrition.hasReliableData, "没有选中菜谱时不应展示营养估算");

  console.log("ALL_FUNCTIONAL_TESTS_PASSED: 12/12 core checks verified.");
}

runAllVerifications();
