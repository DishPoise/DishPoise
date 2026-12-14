/* 首屏先显示个人菜谱，随后按需要分批载入公开库 */
function createLibraryView() {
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
