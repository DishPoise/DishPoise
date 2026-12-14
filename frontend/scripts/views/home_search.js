/* 首页关键词解析和正则线程共用一份搜索状态，离开页面时一起释放 */
function createHomeSearchView() {
  // 线程文件变更时更新版本，避免浏览器继续使用旧脚本
  var workerUrl = "scripts/services/recipe_regex_worker.js?v=20261201a";
  var homeRegexWorker = null;
  var homeRegexTimerId = null;

  /* 每个页面独立保存匹配进度、错误消息和结果 */
  function createSearchState() {
    return { homeRegexPending: false, homeRegexError: "", homeRegexMatches: [] };
  }

  /* 正则表达式交给后台线程，普通句子提取预算、时长和食材 */
  function computeRequest() {
    var query = markdownText(this.homeSearchQuery);
    if (containsRecipeRegexSymbol(query)) {
      return parseMealRequest("");
    }
    return parseMealRequest(query, this.modernRecipes);
  }

  /* 检查输入是否含有正则符号，普通关键词可以直接查找 */
  function containsRecipeRegexSymbol(query) {
    if (/^.*\d+\.\d+\s*(元|块)/.test(query)) {
      query = query.replace(/(\d+)\.(\d+)/g, "$1$2");
    }
    query = query.replace(/([一-鿿])\+(?=[一-鿿])/g, "$1、");
    var symbols = CATALOG_RULES.regexSymbols;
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
      var fields = [recipe.name].concat(recipe.aliases || []);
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
    if (characters.length > CATALOG_RULES.maxKeyword) {
      this.homeRegexError = "正则表达式最多 " + CATALOG_RULES.maxKeyword + " 个字符";
      return;
    }

    var worker = null;
    try {
      worker = new Worker(workerUrl);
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
    homeRegexTimerId = window.setTimeout(handleHomeRegexTimeout, CATALOG_RULES.workerTimeoutMs);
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
    data: createSearchState,
    beforeUnmount: stopHomeRegexSearch,
    watch: { homeRegexSearch: updateHomeRegexSearch },
    computed: {
      mealRequest: computeRequest,
      homeRegexSearch: computeHomeRegexSearch,
      filteredHomeEntries: computeFilteredHomeEntries
    }
  };
}
