/* 组装首页搜索、推荐和收藏的 Vue 配置，供主页面组合使用 */
function createHomeView() {
  // 均衡家常从前多少道里挑有照片的菜，最近做过的多少道暂时往后排
  var featureRange = 48;
  var recentCount = 5;
  // 首页主图和列表留给风味标签的位置不同
  var featuredTagLimit = 2;
  var listTagLimit = 3;
  var dishTips = {
    tomato_egg: "番茄炒出汁再放鸡蛋，留点汤拌饭",
    steamed_bass: "水开了再上锅，葱丝留到最后放",
    garlic_broccoli: "西蓝花先焯一下，出锅还是翠绿的",
    spicy_pork: "青椒边上煸出一点虎皮，吃着更香"
  };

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

  // 两行筛选分别控制做菜条件和个人清单，同一行再点一次即可取消
  var quickChoices = [
    { id: "all", text: "全部" }, { id: "new", text: "新菜" },
    { id: "beginner", text: "新手" }, { id: "fast", text: FAST_RECIPE_MINUTES + "分内" }
  ];
  var personalChoices = [
    { id: "saved", text: "想做" }, { id: "cooked", text: "做过" }, { id: "custom", text: "私房" }
  ];

  /* 初次打开时创建首页搜索、推荐和收藏的页面状态 */
  function createHomeState() {
    return {
      randomDishId: "",
      waitingForPick: false,
      aiPick: "",
      aiWaiting: false,
      onlineSearch: hasOnlineSearch(),
      searchRevision: 0,
      savedRecipeIds: loadBookmarkedIds(),
      homeSearchQuery: "",
      homePersonalFilter: "",
      quickChoices: quickChoices,
      personalChoices: personalChoices,
      homeRecipeCategory: "全部",
      homeCategoryOptions: HOME_MODERN_CATEGORIES,
      categoryOpen: false,
      homeRecipeLimit: PAGE_RULES.homeSize,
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
      var cost = estimateRecipeCost(entry.recipe, page.marketPrices, page.accountState.defaultServings);
      entry.estimatedYuan = cost.estimatedYuan;
      entry.hasPriceEstimate = cost.hasPriceEstimate;
      entry.totalScore = 0;
      entry.tasteMatch = null;
      if (page.fridgeOnly) {
        entry.stockMatch = stockMatch(entry.recipe, page.stockIndex, page.currentServings);
      }
    }
    return entries;
  }

  /* 库存、人数或口味改变后才重新排序，输入关键词只过滤已有结果 */
  function computeBaseRanking() {
    if (this.userTasteProfile.personalized === false) {
      return { entries: standardEntries(this) };
    }
    var recent = [];
    if (followsInterests(this.userTasteProfile)) {
      for (var record of this.cookHistory) {
        if (!record.skipLearning) {
          recent.push(record.recipeId);
        }
        if (recent.length === recentCount) {
          break;
        }
      }
    }
    var preferences = {
      recent: recent, stock: this.stockIndex, history: this.cookHistory,
      goal: this.accountState.dietaryGoal, skill: this.accountState.cookingSkillLevel,
      servings: this.accountState.defaultServings, budget: this.accountState.dailyBudgetYuan
    };
    var ranked = rankRecipesForUser(
      this.modernRecipes, this.userTasteProfile, this.marketPrices,
      this.selectedMarketIngredientId, preferences
    );
    return { entries: ranked, preferences: preferences };
  }

  /* 今天的时间限制不应影响明天的推荐，周菜单也单独使用基础分 */
  function computeRankedEntries() {
    return rankForDinner(this, this.days[0].key);
  }

  /* 清单反查是用户主动选择的条件，关闭个性化时也能使用 */
  function requestedFoods() {
    var ids = new Set();
    for (var item of this.handwritten) {
      ids.add(item.id);
    }
    return ids;
  }

  /* 主料和配料都能匹配，按食材编号识别常用别名 */
  function matchesRequestedFoods(recipe, ids) {
    for (var food of recipe.ingredients) {
      if (ids.has(pantryKey(food))) {
        return true;
      }
    }
    return false;
  }

  /* 只为可见卡片计算营养，避免输入一个字就重算整个库 */
  function ensureWrappedRecipeEntry(entry, userTaste, marketPrices, servings) {
    if (!entry || !entry.recipe) {
      return null;
    }
    var card = wrapLibraryRecipeEntry(entry.recipe, userTaste, marketPrices, servings);
    card.stockMatch = entry.stockMatch;
    card.goalReason = entry.goalReason;
    card.kitchenReason = entry.kitchenReason;
    card.recommended = entry.recommended;
    card.labels = recipeLabels(entry.recipe);
    return card;
  }

  /* 一人食只覆盖本次搜索，不修改家庭默认人数 */
  function searchServings() {
    if (this.mealRequest.single) {
      return 1;
    }
    return this.accountState.defaultServings;
  }

  /* 从搜索页带入预览里的人数，返回其他栏目不重写这道菜的选择 */
  function openSearchRecipe(id) {
    this.handleOpenRecipe(id);
    this.currentServings = this.searchServings;
  }

  /* 统一检索所有做法，保留同名的不同版本。个人清单与做菜条件可以叠加 */
  function searchModern(page, keyword) {
    var request = page.mealRequest;
    var entries = filterHomeRecipeEntries(
      page.rankedEntries, keyword, page.homeQuickFilter, page.savedRecipeIds,
      page.homeRecipeCategory, page.homePersonalFilter, page.cookedCounts
    );
    var result = [];
    var references = [];
    for (var entry of entries) {
      var recipe = entry.recipe;
      if (page.shoppingOnly && !matchesRequestedFoods(recipe, page.requestedFoods)) {
        continue;
      }
      if (page.fridgeOnly && entry.stockMatch.found === 0) {
        continue;
      }
      if (request.single && request.budget) {
        var cost = estimateRecipeCost(recipe, page.marketPrices, 1);
        entry = Object.assign({}, entry, cost);
      }
      if (request.summary && !matchesMealRequest(entry, request)) {
        continue;
      }
      if (page.aiPick === recipe.id) {
        result.unshift(entry);
      } else if (!canRecommendRecipe(recipe)) {
        references.push(entry);
      } else {
        result.push(entry);
      }
    }
    return result.concat(references);
  }

  /* 选中分类后收回菜单，点同一分类可恢复全部 */
  function chooseCategory(name) {
    this.categoryOpen = false;
    if (this.homeRecipeCategory === name) {
      this.homeRecipeCategory = "全部";
      return;
    }
    this.homeRecipeCategory = name;
  }

  /* 主动切换条件时可以一键取消，全部会清除两行选择和分类，保留搜索词 */
  function chooseQuickFilter(id) {
    if (id === "all") {
      this.homePersonalFilter = "";
      this.homeRecipeCategory = "全部";
    }
    if (id === this.homeQuickFilter) {
      this.homeQuickFilter = "all";
      return;
    }
    this.homeQuickFilter = id;
  }

  /* 个人清单可以和上方的做菜条件组合，再次点击取消选择 */
  function choosePersonalFilter(id) {
    if (this.homePersonalFilter === id) {
      this.homePersonalFilter = "";
      return;
    }
    this.homePersonalFilter = id;
  }

  /* 只在用户主动点击后使用在线模型，普通输入始终在手机本地处理 */
  function askForMeal() {
    var query = markdownText(this.homeSearchQuery);
    if (!query || this.homeRegexSearch || this.aiWaiting) {
      return;
    }
    var entries = this.homeSearchCandidates;
    // 已经排除的菜不再加入候选，即使线上服务不可用也遵守这些条件
    var ready = [];
    for (var entry of entries) {
      if (canRecommendRecipe(entry.recipe)) {
        ready.push(entry);
      }
    }
    if (!ready.length) {
      vant.showToast("试试放宽时间或预算");
      return;
    }
    var page = this;
    var revision = this.searchRevision;
    if (!this.onlineSearch || navigator.onLine === false) {
      pickLocally();
      return;
    }
    this.aiWaiting = true;
    var body = buildMealRequest(query, ready);
    requestApiJson("POST", REQUEST_RULES.search, body, receivePick);

    /* 用本机相似度对比主料、菜名和做法。同分时保留用户已有的推荐顺序 */
    function pickLocally() {
      var intent = page.mealRequest;
      var best = ready[0].recipe;
      var bestScore = -1;
      var technique = detectCookingTechnique(query, intent.foods);
      for (var candidate of ready) {
        var score = scoreCandidateRecipeMatch(candidate.recipe, intent.keyword, intent.foods, technique);
        if (score > bestScore) {
          bestScore = score;
          best = candidate.recipe;
        }
      }
      page.aiPick = best.id;
      page.randomDishId = "";
      vant.showToast("本机帮选 · " + best.name);
    }

    /* 请求过期时退出，断网或返回无效编号时从同一批候选中挑选 */
    function receivePick(response) {
      if (revision !== page.searchRevision) {
        return;
      }
      page.aiWaiting = false;
      if (!response || !response.candidate_id) {
        pickLocally();
        return;
      }
      for (var index = 0; index < body.candidates.length; index = index + 1) {
        if (body.candidates[index].id === response.candidate_id) {
          page.aiPick = response.candidate_id;
          page.randomDishId = "";
          vant.showToast("AI 建议 · " + body.candidates[index].name);
          return;
        }
      }
      pickLocally();
    }
  }

  /* 首屏优先从靠前的推荐里找到有实拍图、时间和食材估价的一道菜 */
  function featuredChoices() {
    var entries = [];
    for (var candidate of this.filteredHomeEntries) {
      if (canRecommendRecipe(candidate.recipe)) {
        entries.push(candidate);
      }
    }
    if (this.aiPick || !this.personalized || this.accountState.dietaryGoal !== "balanced") {
      return entries;
    }
    if (entries.length && (entries[0].interestPoints > 0 || entries[0].kitchenReason || entries[0].tooLate)) {
      return entries;
    }
    if (this.homeSearchQuery || this.fridgeOnly || this.shoppingOnly || this.homeQuickFilter !== "all" || this.homePersonalFilter) {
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

  /* 随机选菜不受列表的排序、分页和临时筛选影响，始终遵守忌口 */
  function randomCandidates() {
    var choices = [];
    var avoid = this.userTasteProfile.avoidIngredientIds;
    for (var dish of this.modernRecipes) {
      if (canRecommendRecipe(dish) && !hasAvoidedIngredient(dish, avoid)) {
        choices.push(dish);
      }
    }
    return choices;
  }

  /* 在完整菜谱库里等概率抽取，跳过当前这道，列表和搜索条件保持原样 */
  function nextFeature() {
    if (this.loadedLibraries < 2) {
      this.waitingForPick = true;
      this.requestAll();
      return;
    }
    this.waitingForPick = false;
    var currentId = "";
    if (this.featuredEntry) {
      currentId = this.featuredEntry.recipe.id;
    }
    var others = [];
    for (var recipe of this.randomCandidates) {
      if (recipe.id !== currentId) {
        others.push(recipe);
      }
    }
    if (!others.length) {
      vant.showToast("暂时没有其他符合忌口的菜");
      return;
    }
    // 用户已主动换菜，较早发出的帮选请求不应把它换回去
    this.searchRevision = this.searchRevision + 1;
    this.aiWaiting = false;
    var index = Math.floor(Math.random() * others.length);
    this.randomDishId = others[index].id;
  }

  /* 启动后立刻点换一道时等两批库到齐再抽，避免只在几道招牌菜中循环 */
  function finishPendingPick() {
    if (!this.waitingForPick) {
      return;
    }
    if (this.libraryError) {
      this.waitingForPick = false;
      vant.showToast("菜谱库还没加载完整，请重试");
    } else if (this.loadedLibraries === 2) {
      this.nextFeature();
    }
  }

  /* 先确定候选范围，正则表达式留给后台线程匹配 */
  function computeHomeSearchCandidates() {
    return searchModern(this, this.mealRequest.keyword);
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
        this.searchServings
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
      if (result.length >= PAGE_RULES.homeSize) {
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
    if (this.randomDishId) {
      var dish = this.dishIndex[this.randomDishId];
      if (dish && canRecommendRecipe(dish) && !hasAvoidedIngredient(dish, this.userTasteProfile.avoidIngredientIds)) {
        var entry = { recipe: dish, stockMatch: stockMatch(dish, this.stockIndex, this.searchServings) };
        return ensureWrappedRecipeEntry(entry, this.userTasteProfile, this.marketPrices, this.searchServings);
      }
    }
    if (this.featuredChoices.length > 0) {
      return ensureWrappedRecipeEntry(
        this.featuredChoices[0],
        this.userTasteProfile,
        this.marketPrices,
        this.searchServings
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
    if (this.featuredEntry.kitchenReason) {
      return this.featuredEntry.kitchenReason;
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
      return dish.flavorTags.slice(0, featuredTagLimit).join(" · ");
    }
    var reasons = buildMatchHighlightTags(this.featuredEntry);
    return reasons.join(" · ");
  }

  /* 清单没有内容不代表用户选错了忌口，空结果不再引导清空忌口 */
  function computeHomeEmptyDescription() {
    if (this.homePersonalFilter === "cooked" && !this.cookedCounts.size) {
      return "做完一道菜，或在详情里点「做过」，就能在这里找到它";
    }
    return "没有符合当前条件的菜谱";
  }

  /* 搜索词或筛选变化时自动回到第 1 页 */
  function resetHomeRecipeLimit() {
    this.randomDishId = "";
    this.waitingForPick = false;
    this.searchRevision = this.searchRevision + 1;
    this.aiPick = "";
    this.aiWaiting = false;
    this.homeRecipeLimit = PAGE_RULES.homeSize;
  }

  /* 获取公开来源与类型角标文案 */
  function methodGetRecipeSourceBadge(recipe) {
    if (!recipe || recipe.isCustom) {
      return "";
    }
    if (recipe.sourceType === "yunyoujun") {
      return "食用手册";
    }
    if (recipe.sourceType === "everyday") {
      return "每日食光";
    }
    if (recipe.sourceType === "xiachufang") {
      return "下厨房";
    }
    if (recipe.categoryGroup === "sichuan_cookbook") {
      return "川菜复原";
    }
    if (recipe.sourceName === "HowToCook") {
      return "HowToCook";
    }
    return "";
  }

  /* 先写菜系和风味，只有需要区分参考做法时才留来源，去掉重复的家常标签 */
  function recipeLabels(recipe) {
    var labels = new Set();
    if (recipe.isCustom) {
      labels.add("私房菜");
    } else if (recipe.videoId) {
      labels.add("视频");
    } else if (recipe.reviewReason) {
      labels.add(methodGetRecipeSourceBadge(recipe));
    }
    labels.delete("");
    var cuisine = recipeCuisine(recipe);
    if (cuisine) {
      labels.add(cuisine);
    }
    if (!recipe.tagsMarkdown) {
      for (var tag of recipe.flavorTags || []) {
        if (labels.size >= listTagLimit) {
          break;
        }
        if (tag) {
          labels.add(tag);
        }
      }
    }
    return Array.from(labels);
  }

  /* 追加下一页菜谱展示条数 */
  function methodLoadMoreHomeRecipes() {
    this.homeRecipeLimit = this.homeRecipeLimit + PAGE_RULES.homeSize;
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
    this.categoryOpen = false;
    this.fridgeOnly = false;
    this.shoppingOnly = false;
    this.homeRecipeCategory = "全部";
    this.homeSearchQuery = "";
    this.homeQuickFilter = "all";
    this.homePersonalFilter = "";
    this.selectedMarketIngredientId = "";
  }

  return {
    data: createHomeState,
    watch: {
      loadedLibraries: finishPendingPick,
      libraryError: finishPendingPick,
      "accountState.dietaryGoal": resetHomeRecipeLimit,
      "accountState.cookingSkillLevel": resetHomeRecipeLimit,
      personalized: resetHomeRecipeLimit,
      userTasteProfile: resetHomeRecipeLimit,
      fridgeOnly: resetHomeRecipeLimit,
      shoppingOnly: resetHomeRecipeLimit,
      homePersonalFilter: resetHomeRecipeLimit,
      homeSearchQuery: resetHomeRecipeLimit,
      homeQuickFilter: resetHomeRecipeLimit,
      homeRecipeCategory: resetHomeRecipeLimit,
      selectedMarketIngredientId: resetHomeRecipeLimit
    },
    computed: {
      searchServings: searchServings,
      baseRanking: computeBaseRanking,
      rankedEntries: computeRankedEntries,
      requestedFoods: requestedFoods,
      marketEntries: marketEntries,
      homeSearchCandidates: computeHomeSearchCandidates,
      visibleHomeEntries: computeVisibleHomeEntries,
      hasMoreHomeRecipes: computeHasMoreHomeRecipes,
      featuredEntry: computeFeaturedEntry,
      featuredChoices: featuredChoices,
      randomCandidates: randomCandidates,
      dailyCaption: dailyCaption,
      homeEmptyDescription: computeHomeEmptyDescription
    },
    methods: {
      openSearchRecipe: openSearchRecipe,
      nextFeature: nextFeature,
      askForMeal: askForMeal,
      recipeCuisine: recipeCuisine,
      chooseCategory: chooseCategory,
      chooseQuickFilter: chooseQuickFilter,
      choosePersonalFilter: choosePersonalFilter,
      handleLoadMoreHomeRecipes: methodLoadMoreHomeRecipes,
      handleToggleBookmark: methodToggleBookmark,
      isRecipeSaved: methodIsRecipeSaved,
      getBookmarkIconName: methodGetBookmarkIconName,
      getBookmarkLabel: methodGetBookmarkLabel,
      handleResetHomeFilters: methodResetHomeFilters,
      getRecipeCoverImage: dishArtwork,
      useCoverFallback: useCoverFallback,
      getRecipeMinutesLabel: formatRecipeMinutesLabel,
      getRecipeCostLabel: formatRecipeCostLabel
    }
  };
}
