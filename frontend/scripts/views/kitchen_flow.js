/* 把已选日期、菜谱份量、菜价和实际库存带到下一步，所有操作都复用已有的厨房数据 */
function createKitchenFlowView() {
  // 选菜面板每次显示的候选数，避免把日期和操作按钮挤出屏幕
  var suggestionCount = 4;
  var scopes = [
    { id: "all", text: "全部" }, { id: "saved", text: "想做" },
    { id: "stock", text: "冰箱" }, { id: "custom", text: "私房" }
  ];

  /* 挑菜时保留首页原来的搜索条件，两个输入框互不干扰 */
  function flowState() {
    return { choosingMeal: false, planSearch: "", planScope: "all", planScopes: scopes };
  }

  /* 从首页回到今天的时间表，不受上次查看的日期影响 */
  function openTodayMenu() {
    this.openKitchen("schedule");
    this.selectedDay = this.days[0].key;
  }

  /* 从冰箱直接挑一道能用上现有食材的菜 */
  function chooseStockMeal() {
    this.kitchenTab = "plan";
    this.planScope = "stock";
    this.planSearch = "";
    this.choosingMeal = true;
  }

  /* 从菜单进入挑菜时也能直接用收藏、库存和私房菜筛选 */
  function menuChoices() {
    if (!this.choosingMeal) {
      return [];
    }
    var entries = filterHomeRecipeEntries(
      rankForDinner(this, this.selectedDay), this.planSearch, "all", this.savedRecipeIds, "全部", this.planScope
    );
    var arranged = new Set();
    var arrangedMeals = this.dayMeals;
    if (this.kitchenTab === "schedule") {
      arrangedMeals = this.timedDay;
    }
    for (var meal of arrangedMeals) {
      arranged.add(meal.recipeId);
    }
    var result = [];
    for (var entry of entries) {
      var dish = entry.recipe;
      if (arranged.has(dish.id) || !canRecommendRecipe(dish)) {
        continue;
      }
      var match = stockMatch(dish, this.stockIndex, this.currentServings);
      if (this.planScope === "stock" && !match.found) {
        continue;
      }
      result.push({ dish: dish, match: match, cost: formatRecipeCostLabel(entry), reason: entry.kitchenReason });
      if (result.length === suggestionCount) {
        break;
      }
    }
    return result;
  }

  /* 从冰箱直达自创选料面板，仍由用户确认哪些食材要用 */
  function createFromStock() {
    this.kitchenOpen = false;
    this.activeTab = "studio";
    this.studioMode = "ai";
    this.openFoodPicker();
  }

  /* 菜单上的人数可以各不相同，按每道菜自己的份数估价 */
  function daySummary() {
    var total = 0;
    var priced = 0;
    var pending = 0;
    for (var meal of this.dayMeals) {
      if (!meal.recipe) {
        continue;
      }
      if (!meal.done) {
        pending = pending + 1;
      }
      var cost = estimateRecipeCost(meal.recipe, this.marketPrices, meal.servings);
      if (cost.hasPriceEstimate) {
        total = total + cost.estimatedYuan;
        priced = priced + 1;
      }
    }
    return {
      pending: pending, priced: priced, amount: total.toFixed(2),
      over: total > this.accountState.dailyBudgetYuan
    };
  }

  /* 日历直接显示各天还有多少道菜没做 */
  function plannedCounts() {
    var counts = {};
    for (var meal of this.timedMeals) {
      if (meal.recipe && !meal.done) {
        counts[meal.date] = (counts[meal.date] || 0) + 1;
      }
    }
    return counts;
  }

  /* 当天采购量要先扣除留给前几天的库存 */
  function dayShortages() {
    return shoppingForDay(this.weekMeals, this.stockIndex, this.weekDates, this.selectedDay);
  }

  /* 菜谱页随人数更新缺料，给尚未排进菜单的菜也能预览 */
  function dishShortages() {
    if (!this.activeRecipe) {
      return [];
    }
    var meal = { recipe: this.activeRecipe, servings: this.currentServings };
    return buildShoppingList([meal], this.stockIndex);
  }

  /* 剩余花费只合计有价格的项目，保留没有标价的食材 */
  function shoppingSummary() {
    return summarizeShopping(this.shoppingRows, this.checks, this.shoppingKey);
  }

  /* 从菜单或时间表进清单，直接展示这一天 */
  function shopForDay() {
    this.weekShopping = false;
    this.kitchenTab = "shop";
  }

  /* 确认两个列表都保存后，再一次性刷新界面 */
  function commitKitchenPair(field, value, checks) {
    if (!saveKitchenPair(field, value, checks, this.checks)) {
      vant.showToast("本次修改未保存，请检查本机空间");
      return false;
    }
    this[field] = value;
    this.checks = checks;
    return true;
  }

  /* 清单上的勾选只表示买过，用户确认后才按缺口累加库存 */
  function storePurchases() {
    var page = this;
    var selection = this.shoppingSummary;
    var owner = activeKitchen;
    var localKey = this.toolsKey;
    var scope = this.shoppingKey;
    var items = selection.purchases;
    if (!items.length) {
      return;
    }
    var labels = [];
    for (var row of items) {
      labels.push(row.name + " " + row.missing + " 克");
    }
    confirmChange("把已买的食材放进冰箱？", labels.join("、"), "确认入库", receive);

    /* 另一台设备可能刚刚改过菜单，也可能在确认期间切换了账号 */
    function receive() {
      if (activeKitchen !== owner || page.toolsKey !== localKey || page.shoppingSummary !== selection || page.shoppingKey !== scope) {
        vant.showToast("清单有变化，请重新确认");
        return;
      }
      var stock = receivePurchases(page.stock, items);
      if (!stock) {
        vant.showToast("库存超出范围，请到冰箱核对克数");
        return;
      }
      var checks = Object.assign({}, page.checks);
      var received = new Set();
      for (var row of items) {
        delete checks[scope + row.checkKey];
        received.add(row.id);
      }
      var previous = page.handwritten;
      var rest = [];
      for (var food of previous) {
        if (!received.has(food.id)) {
          rest.push(food);
        }
      }
      var changed = rest.length !== previous.length;
      if (changed && !page.saveTools(rest, page.quickMeals)) {
        return;
      }
      if (page.commitKitchenPair("stock", stock, checks)) {
        vant.showToast("已放入冰箱，清单已更新");
      } else if (changed) {
        page.saveTools(previous, page.quickMeals);
      }
    }
  }

  /* 菜单开做沿用所选日期，单独跟做只匹配今天的同一道菜 */
  function completeKitchenMeal() {
    var today = buildMealDays()[0].key;
    var date = this.cookingDate || today;
    var dish = this.activeRecipe;
    this.cookingDate = "";
    this.removeQuickTask(date, dish.id);
    if (this.weekDates.includes(date)) {
      this.selectedDay = date;
    }
    for (var item of this.plan) {
      if (item.date === date && item.recipeId === dish.id) {
        this.checks[mealDoneKey(date, dish.id)] = true;
        this.saveKitchenList("checks");
        break;
      }
    }
    var usage = usedStock(this.stock, dish, this.currentServings);
    // 先按本顿人数扣库存，再为下一顿恢复默认人数和备料进度
    this.currentServings = this.accountState.defaultServings;
    this.currentStepIndex = 0;
    this.prepCheckedMap = {};
    if (!usage.labels.length) {
      return;
    }
    var page = this;
    var owner = activeKitchen;
    var snapshot = clonePlainData(this.stock);
    var title = "从冰箱扣除这次用量？";
    confirmChange(title, usage.labels.join("、"), "确认扣除", deduct);

    /* 只扣本次确认时看到的余量，绝不覆盖更新后的库存 */
    function deduct() {
      if (owner !== activeKitchen || !sameKitchenValue(snapshot, page.stock)) {
        vant.showToast("库存有变化，请手动核对");
        return;
      }
      page.stock = usage.stock;
      if (page.saveKitchenList("stock")) {
        vant.showToast("冰箱余量已更新");
      }
    }
  }

  /* 从菜单切换到另一天时，恢复那天的开饭时间 */
  function loadDinner() {
    var saved = dinnerForDay(this.dinnerSettings, this.selectedDay);
    this.dinnerTime = saved.time;
    this.singlePot = saved.singlePot;
  }

  /* 首页只显示今天的安排，不跟着选中的日期改变 */
  function todayDinner() {
    return dinnerForDay(this.dinnerSettings, this.days[0].key).time;
  }

  /* 记住这台设备的用餐时间和灶台习惯，不上传额外的个人设置 */
  function rememberDinner() {
    if (!DINNER_TIME_PATTERN.test(this.dinnerTime)) {
      return;
    }
    var settings = {};
    for (var date of this.weekDates) {
      if (this.dinnerSettings[date]) {
        settings[date] = this.dinnerSettings[date];
      }
    }
    settings[this.selectedDay] = { time: this.dinnerTime, singlePot: this.singlePot };
    this.dinnerSettings = settings;
    if (!writeStoredJson(KITCHEN_KEYS.dinner, settings)) {
      vant.showToast("本次开饭时间仅在当前页面生效");
    }
  }

  return {
    data: flowState,
    watch: { selectedDay: loadDinner },
    computed: {
      todayDinner: todayDinner,
      menuChoices: menuChoices, daySummary: daySummary, plannedCounts: plannedCounts,
      dayShortages: dayShortages, dishShortages: dishShortages, shoppingSummary: shoppingSummary
    },
    methods: {
      openTodayMenu: openTodayMenu, chooseStockMeal: chooseStockMeal,
      createFromStock: createFromStock, shopForDay: shopForDay, rememberDinner: rememberDinner,
      commitKitchenPair: commitKitchenPair, storePurchases: storePurchases,
      completeKitchenMeal: completeKitchenMeal
    }
  };
}
