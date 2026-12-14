/* 导航栏以文字实际宽度为准，中文、英文和表情共用一套速度 */
var NAV_NAME_MOTION = {
  pixelsPerSecond: 24,
  minimumSeconds: 2.8,
  holdFraction: 0.15
};
var nameObservers = new WeakMap();

/* 只移动文字超出的部分，两端稍作停留，避免短名字也在晃动 */
function measureNavName(viewport) {
  var text = viewport.firstElementChild;
  var distance = text.scrollWidth - viewport.clientWidth;
  if (distance <= 1 || !viewport.clientWidth) {
    viewport.classList.remove("name-overflow");
    return;
  }
  var travelFraction = 1 - 2 * NAV_NAME_MOTION.holdFraction;
  var seconds = distance / NAV_NAME_MOTION.pixelsPerSecond / travelFraction;
  var duration = Math.max(NAV_NAME_MOTION.minimumSeconds, seconds);
  viewport.style.setProperty("--name-distance", "-" + distance + "px");
  viewport.style.setProperty("--name-duration", duration.toFixed(2) + "s");
  viewport.classList.add("name-overflow");
}

/* 字体加载完成或横竖屏切换后重新测量，不依赖固定的字符上限 */
function observeNavName(viewport) {
  /* 每次回调都读取当前文字 */
  function measure() {
    measureNavName(viewport);
  }
  if (typeof ResizeObserver === "undefined") {
    measure();
    return;
  }
  var observer = new ResizeObserver(measure);
  observer.observe(viewport);
  observer.observe(viewport.firstElementChild);
  nameObservers.set(viewport, observer);
  measure();
}

/* 退出页面时停止监听 */
function releaseNavName(viewport) {
  var observer = nameObservers.get(viewport);
  if (observer) {
    observer.disconnect();
    nameObservers.delete(viewport);
  }
}

var navNameDirective = { mounted: observeNavName, unmounted: releaseNavName };
