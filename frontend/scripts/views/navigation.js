/* 组装导航和开屏的 Vue 配置，供主页面组合使用 */
function createNavigationView() {
  var splashAutoHideMs = 850;
  var splashLeaveAnimMs = 360;
  var splashAutoTimerId = null;
  var splashHideTimerId = null;
  var backListener = null;
  var layers = [
    "updateOpen", "timerListOpen", "focusCooking", "showUtensilPopup", "showScanPopup",
    "showEditorPopup", "foodPickerOpen", "pickOpen", "kitchenOpen", "editingNote", "guideVideoOpen"
  ];

  var TAB_PAGE_TITLES = {
    home: "",
    studio: "自创一道",
    market: "菜价",
    cook: "分步烹饪",
    profile: "我的"
  };

  var returnTab = "home";
  var scrollPositions = {};

  /* 记住各页阅读位置，切回菜谱列表时能接着浏览 */
  function rememberTab(nextTab, previousTab) {
    if (nextTab === "cook") {
      returnTab = previousTab;
    }
    var area = document.querySelector(".page-scroll-area");
    var scroll = document.scrollingElement;
    if (area.scrollHeight > area.clientHeight && window.getComputedStyle(area).overflowY === "auto") {
      scroll = area;
    }
    scrollPositions[previousTab] = scroll.scrollTop;
    this.$nextTick(restorePosition);

    /* 做菜页从菜名开始，其余页面回到离开时的位置 */
    function restorePosition() {
      if (nextTab === "cook") {
        scroll.scrollTop = 0;
      } else {
        scroll.scrollTop = scrollPositions[nextTab] || 0;
      }
    }
  }

  /* 从做菜页返回打开该菜谱的页面 */
  function leaveRecipe() {
    this.activeTab = returnTab;
  }

  /* 初次打开时创建导航和开屏的页面状态 */
  function createNavigationState() {
    return {
      showSplash: true,
      splashLeaving: false,
      splashSvgHtml: renderPotSteamSplashSvg()
    };
  }

  /*
   * 返回当前激活标签页对应的顶部居中标题
   * 返回中文页面标题字符串
   */
  function computeCurrentPageTitle() {
    if (this.activeTab === "profile" && this.profileSubPage === "settings") {
      return "个人信息设置";
    }
    var title = TAB_PAGE_TITLES[this.activeTab];
    if (typeof title === "string") {
      return title;
    }
    return "今日推荐";
  }

  /*
   * 清除开屏残留定时器，避免重播时相互打架
   */
  function clearSplashTimers() {
    if (splashAutoTimerId !== null) {
      window.clearTimeout(splashAutoTimerId);
      splashAutoTimerId = null;
    }
    if (splashHideTimerId !== null) {
      window.clearTimeout(splashHideTimerId);
      splashHideTimerId = null;
    }
  }

  /* 点击或等待开屏结束后先播放淡出动画，再移除幕布 */
  function beginSplashFadeOut() {
    if (!this.showSplash) {
      return;
    }
    clearSplashTimers();
    this.splashLeaving = true;
    var page = this;
    splashHideTimerId = window.setTimeout(finishSplashRemoval, splashLeaveAnimMs);

    /* 等动画结束再移除开屏，防止画面突然消失 */
    function finishSplashRemoval() {
      page.showSplash = false;
      page.splashLeaving = false;
    }
  }

  /* 首次进入和点击品牌图标时都从头播放开屏 */
  function methodReplaySplash() {
    clearSplashTimers();
    this.splashLeaving = false;
    this.showSplash = true;
    splashAutoTimerId = window.setTimeout(this.handleDismissSplash, splashAutoHideMs);
  }

  /* Android 返回键优先关闭最上层操作，停留在首页时才将应用切到后台 */
  function handleDeviceBack() {
    if (this.showSplash) {
      this.handleDismissSplash();
      return;
    }
    for (var index = 0; index < layers.length; index = index + 1) {
      var field = layers[index];
      if (this[field]) {
        this[field] = false;
        return;
      }
    }
    if (this.profileSubPage === "settings") {
      this.handleCloseProfileSettings();
      return;
    }
    if (this.activeTab === "cook") {
      this.leaveRecipe();
      return;
    }
    if (this.activeTab !== "home") {
      this.activeTab = "home";
      return;
    }
    var bridge = getAndroidBridge();
    if (bridge && bridge.isPluginAvailable("App")) {
      bridge.Plugins.App.minimizeApp();
    }
  }

  /* 浏览器使用原生返回逻辑，手机安装包才订阅返回按键 */
  async function mountNavigation() {
    this.handleReplaySplash();
    var bridge = getAndroidBridge();
    if (bridge && bridge.isPluginAvailable("App")) {
      backListener = await bridge.Plugins.App.addListener("backButton", this.handleDeviceBack);
    }
  }

  /* 应用卸载时解除原生事件监听 */
  function releaseNavigation() {
    clearSplashTimers();
    if (backListener) {
      backListener.remove();
      backListener = null;
    }
  }

  return {
    data: createNavigationState,
    mounted: mountNavigation,
    beforeUnmount: releaseNavigation,
    watch: { activeTab: rememberTab },
    computed: {
      currentPageTitle: computeCurrentPageTitle
    },
    methods: {
      leaveRecipe: leaveRecipe,
      handleDeviceBack: handleDeviceBack,
      handleReplaySplash: methodReplaySplash,
      handleDismissSplash: beginSplashFadeOut
    }
  };
}
