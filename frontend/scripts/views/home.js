/* 组装首页搜索、推荐和收藏的 Vue 配置，供主页面组合使用 */
function createHomeView() {
  // 搜索长度按字符计，加载超时按毫秒计。每页只渲染当前要看的菜谱
  var settings = {
    recipeRegexWorkerUrl: "scripts/services/recipe_regex_worker.js?v=20261201a",
    recipeRegexSymbols: ".^$*+?()[]{}|\\",
    recipeRegexMaxLength: 80,
    recipeRegexTimeoutMs: 1200,
    homeRecipePageSize: 24,
    historicalArchiveUrl: "data/recipe_historical_archive.json?v=1.1.0",
    archiveTimeoutMs: 15000
  };
  // 均衡家常从前多少道里挑有照片的菜，最近做过的多少道暂时往后排
  var featureRange = 48;
  var recentCount = 5;
  var dishTips = {
    tomato_egg: "番茄炒出汁再放鸡蛋，留点汤拌饭",
    steamed_bass: "水开了再上锅，葱丝留到最后放",
    garlic_broccoli: "西蓝花先焯一下，出锅还是翠绿的",
    spicy_pork: "青椒边上煸出一点虎皮，吃着更香"
  };
  var homeRegexWorker = null;
  var homeRegexTimerId = null;

  var HOME_MODERN_CATEGORIES = [
    "全部",
    "荤菜",
    "素菜",
    "水产",
    "川菜",
    "汤羹",
    "主食",
    "甜点",
    "早餐",
    "饮品",
    "酱料",
    "视频教程"
  ];

  var MATCH_RING_GRADIENT = {
    "0%": "#D4882A",
    "100%": "#C45630"
  };

  /* 每个标签指定自己的标题和查找方式，现代菜谱共用同一套筛选规则 */
  var libraries = {
    recommended: { title: "家常菜谱", search: searchModern },
    all_modern: { title: "菜谱", search: searchModern },
    archive: { title: "古籍", search: searchArchive }
  };

  /* 初次打开时创建首页搜索、推荐和收藏的页面状态 */
  function createHomeState() {
    return {
      featuredIndex: 0,
      aiPick: "",
      aiMessage: "",
      aiWaiting: false,
      searchRevision: 0,
      savedRecipeIds: loadBookmarkedIds(),
      homeSearchQuery: "",
      homeLibraryMode: "recommended",
      homeRecipeCategory: "全部",
      homeCategoryOptions: HOME_MODERN_CATEGORIES,
      homeRecipeLimit: settings.homeRecipePageSize,
      historicalRecipes: [],
      historicalLoaded: false,
      historicalLoading: false,
      historicalError: "",
      homeRegexPending: false,
      homeRegexError: "",
      homeRegexMatches: [],
      fastRecipeMinutes: FAST_RECIPE_MINUTES,
      homeQuickFilter: "all",
      matchRingGradient: MATCH_RING_GRADIENT
    };
  }

  /* 关闭个性化时沿用目录顺序，仅按明确的忌口和手动筛选条件查找 */
  function standardEntries(page) {
    var entries = [];
    var avoid = page.userTasteProfile.avoidIngredientIds;
    appendLibraryEntries(entries, page.modernRecipes, avoid, page.selectedMarketIngredientId);
    for (var entry of entries) {
      var cost = estimateRecipeCost(entry.recipe, page.marketPrices, page.currentServings);
      entry.estimatedYuan = cost.estimatedYuan;
      entry.hasPriceEstimate = cost.hasPriceEstimate;
      entry.totalScore = 0;
      entry.tasteMatch = null;
      if (page.fridgeOnly) {
        entry.stockMatch = stockMatch(entry.recipe, page.stockIndex);
      }
    }
    return entries;
  }

  /* 库存、人数或口味改变后才重新排序，输入关键词只过滤已有结果 */
  function computeRankedEntries() {
    if (this.userTasteProfile.personalized === false) {
      return standardEntries(this);
    }
    var recent = [];
    var count = Math.min(recentCount, this.cookHistory.length);
    for (var index = 0; index < count; index = index + 1) {
      recent.push(this.cookHistory[index].recipeId);
    }
    var preferences = {
      recent: recent, stock: this.stockIndex,
      goal: this.accountState.dietaryGoal, skill: this.accountState.cookingSkillLevel,
      servings: this.currentServings, budget: this.accountState.dailyBudgetYuan
    };
    return rankRecipesForUser(
      this.modernRecipes, this.userTasteProfile, this.marketPrices,
      this.selectedMarketIngredientId, preferences
    );
  }

  /* 只为可见卡片计算营养，避免输入一个字就重算整个库 */
  function ensureWrappedRecipeEntry(entry, userTaste, marketPrices, servings) {
    if (!entry || !entry.recipe) {
      return null;
    }
    var card = wrapLibraryRecipeEntry(entry.recipe, userTaste, marketPrices, servings);
    card.stockMatch = entry.stockMatch;
    card.goalReason = entry.goalReason;
    return card;
  }

  /* 正则表达式交给后台线程，普通句子提取预算、时长和食材 */
  function computeRequest() {
    var query = markdownText(this.homeSearchQuery);
    if (this.homeLibraryMode === "archive" || containsRecipeRegexSymbol(query)) {
      return parseMealRequest("");
    }
    return parseMealRequest(query);
  }

  /* 同名菜在精选中只保留最高分的做法，全部菜谱仍可查看不同版本 */
  function searchModern(page) {
    var category = "全部";
    if (page.homeLibraryMode === "all_modern") {
      category = page.homeRecipeCategory;
    }
    var request = page.mealRequest;
    var entries = filterHomeRecipeEntries(
      page.rankedEntries, request.keyword, page.homeQuickFilter, page.savedRecipeIds, category
    );
    if (page.aiPick && !entries.length && !request.summary && page.dishIndex[page.aiPick]) {
      entries = filterHomeRecipeEntries(page.rankedEntries, "", page.homeQuickFilter, page.savedRecipeIds, category);
    }
    var names = new Set();
    var result = [];
    var choosing = page.homeLibraryMode === "recommended";
    var personal = page.homeQuickFilter === "saved" || page.homeQuickFilter === "custom";
    for (var index = 0; index < entries.length; index = index + 1) {
      var entry = entries[index];
      var recipe = entry.recipe;
      if (choosing && !personal && !canRecommendRecipe(recipe)) {
        continue;
      }
      if (choosing && !personal && page.userTasteProfile.personalized === false && recipe.isCustom && !page.homeSearchQuery) {
        continue;
      }
      if (page.fridgeOnly && entry.stockMatch.found === 0) {
        continue;
      }
      if (request.summary && !matchesMealRequest(entry, request)) {
        continue;
      }
      if (page.homeLibraryMode === "recommended" && page.homeQuickFilter === "all") {
        if (names.has(recipe.name)) {
          continue;
        }
        names.add(recipe.name);
      }
      if (page.aiPick === recipe.id) {
        result.unshift(entry);
      } else {
        result.push(entry);
      }
    }
    return result;
  }

  /* 只在用户主动点击后使用在线模型，普通输入始终在手机本地处理 */
  function askForMeal() {
    var query = markdownText(this.homeSearchQuery);
    if (!query || this.homeRegexSearch || this.aiWaiting) {
      return;
    }
    var entries = this.homeSearchCandidates;
    if (!entries.length && !this.mealRequest.summary) {
      entries = this.rankedEntries;
    }
    var ready = [];
    for (var entry of entries) {
      if (canRecommendRecipe(entry.recipe)) {
        ready.push(entry);
      }
    }
    if (!ready.length) {
      this.aiMessage = "试试放宽时间或预算";
      return;
    }
    var page = this;
    var revision = this.searchRevision;
    this.aiWaiting = true;
    var body = buildMealRequest(query, ready);
    requestApiJson("POST", API_CONFIG.recipeSearchPath, body, receivePick);

    /* 旧请求、未知编号及网络错误不改变当前搜索 */
    function receivePick(response) {
      if (revision !== page.searchRevision) {
        return;
      }
      page.aiWaiting = false;
      page.aiMessage = "已切换到本地推荐";
      if (!response || !response.candidate_id) {
        return;
      }
      for (var index = 0; index < body.candidates.length; index = index + 1) {
        if (body.candidates[index].id === response.candidate_id) {
          page.aiPick = response.candidate_id;
          page.featuredIndex = 0;
          page.aiMessage = "AI 建议 · " + body.candidates[index].name;
          return;
        }
      }
    }
  }

  /* 首屏优先从靠前的推荐里找到有实拍图、时间和食材估价的一道菜 */
  function featuredChoices() {
    var entries = this.filteredHomeEntries;
    if (!this.personalized || this.accountState.dietaryGoal !== "balanced") {
      return entries;
    }
    if (this.homeSearchQuery || this.fridgeOnly || this.homeQuickFilter !== "all") {
      return entries;
    }
    var selected = [];
    var remaining = [];
    for (var index = 0; index < entries.length; index = index + 1) {
      var entry = entries[index];
      var dish = entry.recipe;
      var hasPhoto = dish.image && !dish.image.includes("images/covers/");
      if (index < featureRange && hasPhoto && dish.cookMinutes && entry.hasPriceEstimate) {
        selected.push(entry);
      } else {
        remaining.push(entry);
      }
    }
    return selected.concat(remaining);
  }

  /* 轮换推荐卡，不修改原有排序 */
  function nextFeature() {
    var length = this.filteredHomeEntries.length;
    if (length) {
      this.featuredIndex = (this.featuredIndex + 1) % length;
    }
  }

  /* 古籍按原文和选中的食材检索 */
  function searchArchive(page, query) {
    var entries = [];
    appendLibraryEntries(entries, page.historicalRecipes, null, page.selectedMarketIngredientId);
    return filterHomeRecipeEntries(entries, query, "all", page.savedRecipeIds, "全部", "historical");
  }

  /* 先确定候选范围，正则表达式留给后台线程匹配 */
  function computeHomeSearchCandidates() {
    var query = markdownText(this.homeSearchQuery);
    if (containsRecipeRegexSymbol(query)) {
      query = "";
    }
    var library = libraries[this.homeLibraryMode];
    return library.search(this, query);
  }

  /* 标题和查找方式来自同一个标签配置 */
  function computeHomeListSectionTitle() {
    return libraries[this.homeLibraryMode].title;
  }

  /* 被忌口筛选清空时优先突出清空按钮 */
  function computeCreateButtonType() {
    if (this.isEmptyBecauseOfAvoid) {
      return "default";
    }
    return "primary";
  }

  /* 检查输入是否含有正则符号，普通关键词可以直接查找 */
  function containsRecipeRegexSymbol(query) {
    if (/^.*\d+\.\d+\s*(元|块)/.test(query)) {
      query = query.replace(/(\d+)\.(\d+)/g, "$1$2");
    }
    var symbols = settings.recipeRegexSymbols;
    for (var index = 0; index < query.length; index = index + 1) {
      if (symbols.indexOf(query[index]) >= 0) {
        return true;
      }
    }
    return false;
  }

  /* 返回需要交给正则线程的表达式和候选菜谱 */
  function computeHomeRegexSearch() {
    var query = markdownText(this.homeSearchQuery);
    if (!containsRecipeRegexSymbol(query)) {
      return null;
    }
    return { query: query, entries: this.homeSearchCandidates };
  }

  /* 返回正则匹配后的条目，普通搜索直接显示筛选好的候选 */
  function computeFilteredHomeEntries() {
    if (this.homeRegexSearch) {
      return this.homeRegexMatches;
    }
    return this.homeSearchCandidates;
  }

  /* 将长菜单分批显示，并为当前可见条目的卡片按需补全契合度、估价与热量 */
  function computeVisibleHomeEntries() {
    var sliced = this.filteredHomeEntries.slice(0, this.homeRecipeLimit);
    var wrapped = [];
    for (var index = 0; index < sliced.length; index = index + 1) {
      var ready = ensureWrappedRecipeEntry(
        sliced[index],
        this.userTasteProfile,
        this.marketPrices,
        this.currentServings
      );
      if (ready) {
        wrapped.push(ready);
      }
    }
    return wrapped;
  }

  /* 菜价页只渲染首批关联菜，更多结果可在首页查看 */
  function marketEntries() {
    var result = [];
    for (var entry of this.rankedEntries) {
      if (result.length >= settings.homeRecipePageSize) {
        break;
      }
      if (!canRecommendRecipe(entry.recipe)) {
        continue;
      }
      result.push(ensureWrappedRecipeEntry(entry, this.userTasteProfile, this.marketPrices, this.currentServings));
    }
    return result;
  }

  /* 判断首页当前列表是否还有未展开的更多菜谱 */
  function computeHasMoreHomeRecipes() {
    return this.filteredHomeEntries.length > this.visibleHomeEntries.length;
  }

  /*
   * 计算首页顶部最契合焦点菜谱条目
   */
  function computeFeaturedEntry() {
    if (this.filteredHomeEntries.length > 0) {
      return ensureWrappedRecipeEntry(
        this.featuredChoices[this.featuredIndex % this.featuredChoices.length],
        this.userTasteProfile,
        this.marketPrices,
        this.currentServings
      );
    }
    return null;
  }

  /* 推荐图下方优先放下厨笔记，其次是和这道菜有关的备料提示 */
  function dailyCaption() {
    var dish = this.featuredEntry.recipe;
    if (this.personalized && this.dishNotes[dish.id]) {
      return this.dishNotes[dish.id];
    }
    var match = this.featuredEntry.stockMatch;
    if (match && match.found > 0) {
      return "冰箱里有 " + match.found + " 种食材能用上";
    }
    if (this.featuredEntry.goalReason && this.accountState.dietaryGoal !== "balanced") {
      return this.featuredEntry.goalReason;
    }
    if (dishTips[dish.id]) {
      return dishTips[dish.id];
    }
    if (dish.flavorTags && dish.flavorTags.length) {
      return dish.flavorTags.slice(0, 2).join(" · ");
    }
    var reasons = buildMatchHighlightTags(this.featuredEntry);
    return reasons.join(" · ");
  }

  /*
   * 判断首页列表为空是否主要由忌口过滤导致
   * 返回布尔值
   */
  function computeIsEmptyBecauseOfAvoid() {
    if (this.homeSearchQuery.trim()) {
      return false;
    }
    return (
      this.filteredHomeEntries.length === 0 &&
      this.recipes.length > 0 &&
      this.userTasteProfile.avoidIngredientIds.length > 0
    );
  }

  /*
   * 根据当前空列表原因返回清晰的引导文案
   * 返回空状态描述文字
   */
  function computeHomeEmptyDescription() {
    if (this.homeSearchQuery.trim()) {
      if (this.homeLibraryMode === "recommended" && this.homeQuickFilter === "all") {
        return "精选里没找到，试试「全部菜谱」里的其他做法和视频";
      }
      return "没有找到符合搜索条件的菜谱";
    }
    if (this.isEmptyBecauseOfAvoid) {
      return "已按忌口隐藏相关菜谱，可在「我的」调整";
    }
    return "当前分类下暂无菜谱，可以新建一道私房菜或查看全部";
  }

  /*
   * 按需加载古籍档案，避免影响首屏开启速度
   * 参数 app 为 Vue 组件实例
   */
  function loadHistoricalArchiveData(app) {
    if (!app || app.historicalLoaded || app.historicalLoading) {
      return;
    }
    if (window.location.protocol === "file:") {
      app.historicalError = "当前为本地文件协议，请通过本地预览服务打开以按需查看古籍档案";
      return;
    }
    app.historicalLoading = true;
    app.historicalError = "";

    var request = new window.XMLHttpRequest();
    request.open("GET", settings.historicalArchiveUrl);
    request.responseType = "json";
    request.timeout = settings.archiveTimeoutMs;
    request.onload = handleArchiveLoaded;
    request.onerror = handleArchiveFailed;
    request.ontimeout = handleArchiveFailed;
    request.send(null);

    /* 成功解析古籍 JSON 数组后写入响应数据 */
    function handleArchiveLoaded() {
      app.historicalLoading = false;
      if (request.status >= 200 && request.status < 300 && Array.isArray(request.response)) {
        app.historicalRecipes = request.response;
        app.historicalLoaded = true;
        return;
      }
      app.historicalError = "古籍档案加载失败，请点击重试";
    }

    /* 断网或请求异常时展示温和重试提示 */
    function handleArchiveFailed() {
      app.historicalLoading = false;
      app.historicalError = "古籍档案暂时无法加载，请点击重试";
    }
  }

  /* 切换菜谱库标签时重置分页条数，并在切到古籍档案时触发按需加载 */
  function handleHomeLibraryModeChange(nextMode) {
    resetHomeRecipeLimit.call(this);
    if (nextMode === "archive") {
      loadHistoricalArchiveData(this);
    }
  }

  /* 搜索词或筛选变化时自动回到第 1 页 */
  function resetHomeRecipeLimit() {
    this.featuredIndex = 0;
    this.searchRevision = this.searchRevision + 1;
    this.aiPick = "";
    this.aiWaiting = false;
    this.aiMessage = "";
    this.homeRecipeLimit = settings.homeRecipePageSize;
  }

  /* 获取公开来源与类型角标文案 */
  function methodGetRecipeSourceBadge(recipe) {
    if (!recipe || recipe.isCustom) {
      return "";
    }
    if (recipe.sourceType === "yunyoujun") {
      return "食用手册";
    }
    if (recipe.sourceType === "xiachufang") {
      return "下厨房";
    }
    if (recipe.sourceType === "historical") {
      return "古籍档案";
    }
    if (recipe.categoryGroup === "sichuan_cookbook") {
      return "川菜复原";
    }
    if (recipe.sourceName === "HowToCook") {
      return "HowToCook";
    }
    return "";
  }

  /* 点选海量菜谱分类胶囊 */
  function methodSelectHomeCategory(categoryName) {
    this.homeRecipeCategory = categoryName;
  }

  /* 追加下一页菜谱展示条数 */
  function methodLoadMoreHomeRecipes() {
    this.homeRecipeLimit = this.homeRecipeLimit + settings.homeRecipePageSize;
  }

  /* 重试加载古籍档案 */
  function methodRetryLoadArchive() {
    this.historicalLoaded = false;
    loadHistoricalArchiveData(this);
  }

  /*
   * 切换菜谱收藏状态并写入本地存储
   * 参数 recipeId 为菜谱编号
   */
  function methodToggleBookmark(recipeId) {
    var next = this.savedRecipeIds.slice();
    var existingIndex = next.indexOf(recipeId);
    var message = "已加入想做清单";
    if (existingIndex >= 0) {
      next.splice(existingIndex, 1);
      message = "已取消收藏";
    } else {
      next.push(recipeId);
    }
    if (!saveBookmarkedIds(next)) {
      vant.showToast("收藏未保存，请检查本机空间");
      return;
    }
    this.savedRecipeIds = next;
    vant.showToast(message);
  }

  /*
   * 判断菜谱是否已收藏
   * 参数 recipeId 为菜谱编号
   * 返回布尔值
   */
  function methodIsRecipeSaved(recipeId) {
    return this.savedRecipeIds.indexOf(recipeId) >= 0;
  }

  /*
   * 返回收藏按钮对应的 Vant 图标名
   * 参数 recipeId 为菜谱编号
   * 返回图标名称
   */
  function methodGetBookmarkIconName(recipeId) {
    if (this.isRecipeSaved(recipeId)) {
      return "star";
    }
    return "star-o";
  }

  /*
   * 返回收藏按钮中文文案
   * 参数 recipeId 为菜谱编号
   * 返回文案字符串
   */
  function methodGetBookmarkLabel(recipeId) {
    if (this.isRecipeSaved(recipeId)) {
      return "已收藏想做";
    }
    return "加入想做";
  }

  /*
   * 重置首页所有搜索和筛选条件
   */
  function methodResetHomeFilters() {
    this.fridgeOnly = false;
    this.homeRecipeCategory = "全部";
    this.homeSearchQuery = "";
    this.homeQuickFilter = "all";
    this.selectedMarketIngredientId = "";
  }

  /* 停止过期或超时的匹配，避免旧结果覆盖最新输入 */
  function stopHomeRegexSearch() {
    if (homeRegexWorker) {
      homeRegexWorker.terminate();
      homeRegexWorker = null;
    }
    if (homeRegexTimerId !== null) {
      window.clearTimeout(homeRegexTimerId);
      homeRegexTimerId = null;
    }
  }

  /* 提取可搜索字段，线程只需接收纯文本 */
  function collectHomeRegexFields(entries) {
    var recipeFields = [];
    for (var index = 0; index < entries.length; index = index + 1) {
      var recipe = entries[index].recipe;
      var fields = [recipe.name];
      fields = fields.concat(recipe.flavorTags);
      for (var ingredientIndex = 0; ingredientIndex < recipe.ingredients.length; ingredientIndex = ingredientIndex + 1) {
        fields.push(recipe.ingredients[ingredientIndex].name);
      }
      recipeFields.push(fields);
    }
    return recipeFields;
  }

  /* 输入或快捷筛选变化时搜索，格式错误和超时显示在输入框下方 */
  function updateHomeRegexSearch(search) {
    stopHomeRegexSearch();
    this.homeRegexMatches = [];
    this.homeRegexError = "";
    this.homeRegexPending = false;
    if (!search) {
      return;
    }
    var characters = Array.from(search.query);
    if (characters.length > settings.recipeRegexMaxLength) {
      this.homeRegexError = "正则表达式最多 " + settings.recipeRegexMaxLength + " 个字符";
      return;
    }

    var worker = null;
    try {
      worker = new Worker(settings.recipeRegexWorkerUrl);
    } catch (error) {
      this.homeRegexError = "当前页面无法运行正则搜索";
      return;
    }
    var app = this;
    var fields = collectHomeRegexFields(search.entries);
    this.homeRegexPending = true;
    homeRegexWorker = worker;
    worker.onmessage = receiveHomeRegexMatches;
    worker.onerror = handleHomeRegexError;
    homeRegexTimerId = window.setTimeout(handleHomeRegexTimeout, settings.recipeRegexTimeoutMs);
    var request = { query: search.query, fields: fields };
    worker.postMessage(request);

    /* 按原顺序取回匹配条目，保留已有推荐排序 */
    function receiveHomeRegexMatches(event) {
      if (homeRegexWorker !== worker) {
        return;
      }
      var result = event.data;
      var matches = [];
      for (var index = 0; index < result.indexes.length; index = index + 1) {
        var entryIndex = result.indexes[index];
        matches.push(search.entries[entryIndex]);
      }
      app.homeRegexMatches = matches;
      finishHomeRegexSearch(result.error);
    }

    /* 线程加载失败时提示用户 */
    function handleHomeRegexError() {
      finishHomeRegexSearch("当前页面无法运行正则搜索");
    }

    /* 匹配超时后结束线程，让用户可以简化表达式 */
    function handleHomeRegexTimeout() {
      finishHomeRegexSearch("正则匹配超时，请简化表达式");
    }

    /* 仅结束本次搜索，保留后来启动的搜索 */
    function finishHomeRegexSearch(message) {
      if (homeRegexWorker !== worker) {
        return;
      }
      stopHomeRegexSearch();
      app.homeRegexError = message;
      app.homeRegexPending = false;
    }
  }

  return {
    data: createHomeState,
    beforeUnmount: stopHomeRegexSearch,
    watch: {
      homeRegexSearch: updateHomeRegexSearch,
      "accountState.dietaryGoal": resetHomeRecipeLimit,
      "accountState.cookingSkillLevel": resetHomeRecipeLimit,
      personalized: resetHomeRecipeLimit,
      userTasteProfile: resetHomeRecipeLimit,
      fridgeOnly: resetHomeRecipeLimit,
      homeLibraryMode: handleHomeLibraryModeChange,
      homeSearchQuery: resetHomeRecipeLimit,
      homeQuickFilter: resetHomeRecipeLimit,
      homeRecipeCategory: resetHomeRecipeLimit,
      selectedMarketIngredientId: resetHomeRecipeLimit
    },
    computed: {
      rankedEntries: computeRankedEntries,
      marketEntries: marketEntries,
      mealRequest: computeRequest,
      homeSearchCandidates: computeHomeSearchCandidates,
      homeRegexSearch: computeHomeRegexSearch,
      filteredHomeEntries: computeFilteredHomeEntries,
      visibleHomeEntries: computeVisibleHomeEntries,
      hasMoreHomeRecipes: computeHasMoreHomeRecipes,
      homeListSectionTitle: computeHomeListSectionTitle,
      featuredEntry: computeFeaturedEntry,
      featuredChoices: featuredChoices,
      dailyCaption: dailyCaption,
      isEmptyBecauseOfAvoid: computeIsEmptyBecauseOfAvoid,
      homeEmptyDescription: computeHomeEmptyDescription,
      createButtonType: computeCreateButtonType
    },
    methods: {
      nextFeature: nextFeature,
      askForMeal: askForMeal,
      recipeCuisine: recipeCuisine,
      getRecipeSourceBadge: methodGetRecipeSourceBadge,
      handleSelectHomeCategory: methodSelectHomeCategory,
      handleLoadMoreHomeRecipes: methodLoadMoreHomeRecipes,
      handleRetryLoadArchive: methodRetryLoadArchive,
      handleToggleBookmark: methodToggleBookmark,
      isRecipeSaved: methodIsRecipeSaved,
      getBookmarkIconName: methodGetBookmarkIconName,
      getBookmarkLabel: methodGetBookmarkLabel,
      handleResetHomeFilters: methodResetHomeFilters,
      getRecipeCoverImage: resolveRecipeDisplayImage,
      getRecipeMinutesLabel: formatRecipeMinutesLabel,
      getRecipeCostLabel: formatRecipeCostLabel
    }
  };
}
