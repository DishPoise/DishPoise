/* 首屏先显示个人菜谱，随后按需要分批载入公开库 */
function createLibraryView() {
  // 两批菜谱的等待时间按毫秒计。用户主动查找时直接加载
  var firstDelay = 120;
  var secondDelay = 1500;
  var nextLoad = null;
  var idleLoad = null;
  var pending = false;
  var stopped = false;

  /* 公开菜谱保持只读，Vue 只跟踪两个库的加载进度 */
  function libraryState() {
    return { loadedLibraries: 0, libraryError: "", waitingForLibrary: false };
  }

  /* 等首屏绘制后再解析第一批菜谱，用户主动查找时可以提前加载 */
  function startLoading() {
    nextLoad = window.setTimeout(this.loadLibrary, firstDelay);
  }

  /* 用户正在滑动或做菜时避开主线程繁忙时段 */
  function schedulePool() {
    if (window.requestIdleCallback) {
      idleLoad = window.requestIdleCallback(this.loadLibrary, { timeout: secondDelay });
      return;
    }
    this.loadLibrary();
  }

  /* 单次只加载一个文件，失败时保留已载入的数据供离线使用 */
  function loadLibrary() {
    if (pending || stopped || this.loadedLibraries >= 2) {
      return;
    }
    window.clearTimeout(nextLoad);
    if (idleLoad !== null) {
      window.cancelIdleCallback(idleLoad);
      idleLoad = null;
    }
    var page = this;
    var sources = document.querySelectorAll("script[data-library]");
    var script = document.createElement("script");
    script.src = sources[page.loadedLibraries].dataset.library;
    script.onload = onLibraryLoaded;
    script.onerror = onLibraryFailed;
    page.libraryError = "";
    pending = true;
    document.head.appendChild(script);

    /* 校验数据后才允许对应的菜谱进入推荐 */
    function onLibraryLoaded() {
      pending = false;
      if (stopped) {
        return;
      }
      var valid = Array.isArray(window.RECIPE_CURATED_LIBRARY);
      if (page.loadedLibraries === 1) {
        valid = Array.isArray(window.RECIPE_SEARCH_POOL);
      }
      if (!valid) {
        onLibraryFailed();
        return;
      }
      page.loadedLibraries = page.loadedLibraries + 1;
      if (page.loadedLibraries === 1) {
        if (page.waitingForLibrary) {
          page.loadLibrary();
        } else {
          nextLoad = window.setTimeout(page.schedulePool, secondDelay);
        }
      }
    }

    /* 只提示一次错误，保留手动重试入口 */
    function onLibraryFailed() {
      pending = false;
      page.libraryError = "菜谱库未加载完整";
    }
  }

  /* 查找、规划菜单或打开编辑器时优先补齐检索池 */
  function requestAll() {
    this.waitingForLibrary = true;
    this.loadLibrary();
  }

  /* 页面关闭时不再发起下一次加载 */
  function stopLoading() {
    stopped = true;
    window.clearTimeout(nextLoad);
    if (idleLoad !== null) {
      window.cancelIdleCallback(idleLoad);
    }
  }

  /* 只在比较时忽略空格和大小写，保留用户输入的标点和排版 */
  function titleKey(name) {
    return name.replace(/\s+/g, "").toLowerCase();
  }

  /* 不同设备收到菜谱的先后顺序可能不同，按固定编号分配重名版本 */
  function compareDishIds(left, right) {
    return left.id.localeCompare(right.id);
  }

  /* 先保留明确写好的版本名，只有撞名的私房菜才需要另加标记 */
  function distinguishVersions(recipes) {
    var occupied = new Set();
    var repeated = new Set();
    var personal = [];
    for (var dish of recipes) {
      var key = titleKey(dish.name);
      if (occupied.has(key)) {
        repeated.add(key);
      }
      occupied.add(key);
      if (dish.isCustom) {
        personal.push(dish);
      } else {
        // 用户用旧菜名保存过私房菜时，也能和现在的内置版本区分
        var base = recipeBaseTitle(key);
        if (base !== key) {
          repeated.add(base);
          for (var alias of dish.aliases || []) {
            repeated.add(titleKey(alias));
          }
        }
      }
    }
    personal.sort(compareDishIds);
    var versions = new Map();
    for (var recipe of personal) {
      if (repeated.has(titleKey(recipe.name))) {
        versions.set(recipe.id, versionCopy(recipe, occupied));
      }
    }
    for (var index = 0; index < recipes.length; index = index + 1) {
      var replacement = versions.get(recipes[index].id);
      if (replacement) {
        recipes[index] = replacement;
      }
    }
  }

  /* 只给展示副本加后缀，原始名称和 Markdown 仍留在编辑器与备份中 */
  function versionCopy(recipe, occupied) {
    var original = recipe.name.trim();
    var edition = original.match(/【([^【】]+)版】$/);
    var base = recipeBaseTitle(original);
    var label = "私房";
    if (recipe.tutorialVersion) {
      label = "自创";
    }
    var cuisine = recipeCuisine(recipe);
    if (cuisine && cuisine !== "家常") {
      label = cuisine;
    }
    if (edition && edition[1] !== label) {
      label = edition[1] + label;
    }
    var suffix = "【" + label + "版】";
    var number = 2;
    while (occupied.has(titleKey(base + suffix))) {
      suffix = "【" + label + number + "版】";
      number = number + 1;
    }
    occupied.add(titleKey(base + suffix));
    var copy = Object.assign({}, recipe);
    copy.name = base + suffix;
    copy.aliases = (recipe.aliases || []).concat([recipe.name]);
    if (recipe.nameMarkdown) {
      var formatted = recipe.nameMarkdown;
      if (edition) {
        formatted = formatted.replace(edition[0], "");
      }
      copy.nameMarkdown = formatted + suffix;
    }
    return copy;
  }

  /* 根据加载进度构建现代菜谱列表，用编号消除重复导入 */
  function modernRecipes() {
    var recipes = this.recipes.concat(AI_EXTENDED_RECIPE_KB);
    if (this.loadedLibraries >= 1) {
      recipes = recipes.concat(RECIPE_CURATED_LIBRARY);
    }
    if (this.loadedLibraries >= 2) {
      recipes = recipes.concat(RECIPE_SEARCH_POOL);
    }
    var seen = new Set();
    var result = [];
    for (var index = 0; index < recipes.length; index = index + 1) {
      var recipe = recipes[index];
      if (recipe.id && recipe.name && !seen.has(recipe.id)) {
        seen.add(recipe.id);
        result.push(recipe);
      }
    }
    distinguishVersions(result);
    return result;
  }

  /* 从菜单、计时器和做菜页都可以按编号快速找到同一道菜 */
  function dishIndex() {
    var result = Object.create(null);
    for (var index = 0; index < this.modernRecipes.length; index = index + 1) {
      var recipe = this.modernRecipes[index];
      result[recipe.id] = recipe;
    }
    return result;
  }

  return {
    data: libraryState,
    mounted: startLoading,
    beforeUnmount: stopLoading,
    watch: {
      homeSearchQuery: requestAll,
      homeQuickFilter: requestAll,
      homePersonalFilter: requestAll,
      homeRecipeCategory: requestAll,
      kitchenOpen: requestAll,
      showEditorPopup: requestAll
    },
    computed: { modernRecipes: modernRecipes, dishIndex: dishIndex },
    methods: { loadLibrary: loadLibrary, requestAll: requestAll, schedulePool: schedulePool }
  };
}
