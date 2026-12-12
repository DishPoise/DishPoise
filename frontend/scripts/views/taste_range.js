/* 每行对应一个口味维度，拖动时只预览，松手后再把结果交给偏好草稿 */
function createTasteRangeControl() {
  var dragThreshold = 5;

  /* 一次只跟踪一根手指，避免双指误触 */
  function createRangeState() {
    return { pointer: null, preview: null, originX: 0, originY: 0, anchor: 0, moving: false };
  }

  /* 拖动过程中显示预览区间，取消手势后恢复原值 */
  function shownRange() {
    return this.preview || this.range;
  }

  /* 轨道只跨越第一个到最后一个档位的中心 */
  function trackStyle() {
    var count = this.group.options.length;
    return { marginInline: 50 / count + "%" };
  }

  /* 将离散的档位下标转成可见位置 */
  function stopPosition(index) {
    var last = this.group.options.length - 1;
    return (index * 100 / last) + "%";
  }

  /* 区间内所有档位都高亮，包括两个端点 */
  function isSelected(index) {
    var range = this.visibleRange;
    if (!range) {
      return false;
    }
    return index >= range[0] && index <= range[1];
  }

  /* 把触点吸附到最近的档位，拖出轨道时停在边界 */
  function nearestStop(clientX) {
    var bounds = this.$refs.track.getBoundingClientRect();
    var ratio = (clientX - bounds.left) / bounds.width;
    var position = Math.max(0, Math.min(1, ratio));
    return Math.round(position * (this.group.options.length - 1));
  }

  /* 拖动离手指较近的一端，另一端保持原位 */
  function beginRange(event) {
    if (!event.isPrimary || event.button !== 0 || this.pointer !== null) {
      return;
    }
    this.pointer = event.pointerId;
    this.originX = event.clientX;
    this.originY = event.clientY;
    this.anchor = this.nearestStop(event.clientX);
    if (this.range) {
      var middle = (this.range[0] + this.range[1]) / 2;
      if (this.anchor <= middle) {
        this.anchor = this.range[1];
      } else {
        this.anchor = this.range[0];
      }
    }
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  /* 手指斜着滑动时，按移动距离较大的方向判断用户的意图 */
  function isHorizontalMove(point) {
    var horizontal = Math.abs(point.clientX - this.originX);
    var vertical = Math.abs(point.clientY - this.originY);
    return horizontal >= dragThreshold && horizontal > vertical;
  }

  /* 拖动滑条时阻止浏览器惯性滚动，避免下一次点保存只停下滚动 */
  function preventSwipeScroll(event) {
    if (this.pointer === null || event.touches.length !== 1 || !event.cancelable) {
      return;
    }
    if (this.moving || this.isHorizontalMove(event.touches[0])) {
      event.preventDefault();
    }
  }

  /* 纵向滚动由浏览器处理，横向拖动才开始调整范围 */
  function moveRange(event) {
    if (this.pointer !== event.pointerId) {
      return;
    }
    if (!this.moving && !this.isHorizontalMove(event)) {
      return;
    }
    this.moving = true;
    var end = this.nearestStop(event.clientX);
    this.preview = [Math.min(this.anchor, end), Math.max(this.anchor, end)];
  }

  /* 松手时提交一次区间变化，轻点则等同于点击档位文字 */
  function finishRange(event) {
    if (this.pointer !== event.pointerId) {
      return;
    }
    this.moveRange(event);
    if (this.moving) {
      this.$emit("change", this.preview);
    } else {
      this.tapStop(this.nearestStop(event.clientX));
    }
    this.cancelRange();
  }

  /* 手势被系统打断时丢弃预览 */
  function cancelRange() {
    this.pointer = null;
    this.preview = null;
    this.moving = false;
  }

  /* 文字按钮支持键盘、读屏和触屏操作 */
  function tapStop(index) {
    this.$emit("select", index);
  }

  /* 已经全选时再点一次即可取消整行 */
  function toggleGroup() {
    if (isFullTasteRange(this.group, this.range)) {
      this.$emit("change", null);
    } else {
      this.$emit("change", [0, this.group.options.length - 1]);
    }
  }

  /* 清空本行，不影响其他口味和忌口 */
  function clearGroup() {
    this.$emit("change", null);
  }

  return {
    template: "#taste-range-template",
    props: ["group", "range"],
    emits: ["change", "select"],
    data: createRangeState,
    computed: {
      visibleRange: shownRange,
      trackStyle: trackStyle
    },
    methods: {
      stopPosition: stopPosition,
      isSelected: isSelected,
      nearestStop: nearestStop,
      beginRange: beginRange,
      moveRange: moveRange,
      isHorizontalMove: isHorizontalMove,
      preventSwipeScroll: preventSwipeScroll,
      finishRange: finishRange,
      cancelRange: cancelRange,
      tapStop: tapStop,
      toggleGroup: toggleGroup,
      clearGroup: clearGroup,
      describeRange: describeTasteRange,
      isFull: isFullTasteRange
    }
  };
}
