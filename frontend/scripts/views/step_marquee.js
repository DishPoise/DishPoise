/* 组装步骤标题滚动的 Vue 配置，供主页面组合使用 */
function createStepMarqueeView() {
  var settings = {
    stepPillMarqueeGapPx: 28,
    stepPillMarqueeSpeedPxPerSec: 32,
    stepPillMarqueeMinDurationSec: 4.5
  };

  /* 初次打开时创建步骤标题滚动的页面状态 */
  function createStepMarqueeState() {
    return {
      activeStepMarquee: createStillMarquee(-1)
    };
  }

  /* 步骤切换和窗口变宽时，都要等 Vue 更新完文字再测量 */
  function scheduleStepPillMeasure() {
    if (this.activeTab !== "cook") {
      return;
    }
    this.activeStepMarquee = createStillMarquee(this.currentStepIndex);
    this.$nextTick(this.measureStepText);
  }

  /* 还未测量或文字能够放下时，返回不滚动的状态 */
  function createStillMarquee(stepIndex) {
    return {
      stepIndex: stepIndex,
      overflowing: false,
      travelPx: 0,
      durationSec: settings.stepPillMarqueeMinDurationSec
    };
  }

  /* 开始监听窗口变化，兼顾首次进入时已经选中步骤的情况 */
  function startMeasuring() {
    window.addEventListener("resize", this.scheduleStepMeasure);
    this.scheduleStepMeasure();
  }

  /* 移除同一个回调，避免重复挂载时重复测量 */
  function stopMeasuring() {
    window.removeEventListener("resize", this.scheduleStepMeasure);
  }

  /* 测算当前选中步骤按钮文字是否超出可视宽度，超长时启用无缝滚动播放 */
  function measureActiveStepPillOverflow() {
    if (this.activeTab !== "cook") {
      return;
    }
    var viewportEl = window.document.querySelector(".cook-step-pill-btn.is-step-selected .step-pill-viewport");
    if (!viewportEl || viewportEl.clientWidth <= 0) {
      return;
    }
    /* 点击下一步时只横向移动标题栏，不改变用户正在阅读的位置 */
    var button = viewportEl.closest(".cook-step-pill-btn");
    var picker = viewportEl.closest(".step-picker");
    if (button && picker) {
      var bounds = button.getBoundingClientRect();
      var visible = picker.getBoundingClientRect();
      if (bounds.left < visible.left) {
        picker.scrollLeft = picker.scrollLeft + bounds.left - visible.left;
      } else if (bounds.right > visible.right) {
        picker.scrollLeft = picker.scrollLeft + bounds.right - visible.right;
      }
    }
    var trackEl = viewportEl.querySelector(".step-pill-track");
    if (!trackEl) {
      return;
    }
    var stepIndex = this.currentStepIndex;
    var textWidth = Math.ceil(trackEl.scrollWidth);
    var visibleWidth = Math.floor(viewportEl.clientWidth);
    if (textWidth > visibleWidth + 2) {
      var travelPx = textWidth + settings.stepPillMarqueeGapPx;
      var durationSec = travelPx / settings.stepPillMarqueeSpeedPxPerSec;
      if (durationSec < settings.stepPillMarqueeMinDurationSec) {
        durationSec = settings.stepPillMarqueeMinDurationSec;
      }
      this.activeStepMarquee = {
        stepIndex: stepIndex,
        overflowing: true,
        travelPx: travelPx,
        durationSec: Math.round(durationSec * 10) / 10
      };
      return;
    }
    this.activeStepMarquee = createStillMarquee(stepIndex);
  }

  /* 判断指定下标的步骤胶囊当前是否处于选中且文字超长滚动状态 */
  function methodIsStepPillOverflowing(stepIndex) {
    return this.activeStepMarquee.overflowing && this.activeStepMarquee.stepIndex === stepIndex;
  }

  /* 返回选中且超长步骤胶囊的跑马灯距离与时长样式变量 */
  function methodGetStepPillMarqueeStyle(stepIndex) {
    if (!this.isStepPillOverflowing(stepIndex)) {
      return {};
    }
    return {
      "--step-marquee-distance": String(this.activeStepMarquee.travelPx) + "px",
      "--step-marquee-duration": String(this.activeStepMarquee.durationSec) + "s"
    };
  }

  return {
    data: createStepMarqueeState,
    mounted: startMeasuring,
    beforeUnmount: stopMeasuring,
    watch: {
      activeTab: scheduleStepPillMeasure,
      activeRecipeId: scheduleStepPillMeasure,
      currentStepIndex: scheduleStepPillMeasure
    },
    methods: {
      isStepPillOverflowing: methodIsStepPillOverflowing,
      getStepPillMarqueeStyle: methodGetStepPillMarqueeStyle,
      measureStepText: measureActiveStepPillOverflow,
      scheduleStepMeasure: scheduleStepPillMeasure
    }
  };
}
