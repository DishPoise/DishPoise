/* 用同一套反馈覆盖普通按钮、Vant 控件和带点击操作的卡片 */
var PRESS_CONTROLS = [
  "button", "[role='button']", "[role='tab']", "[role='checkbox']", "[role='radio']",
  ".van-haptics-feedback", ".van-tabbar-item", ".van-popup__close-icon",
  ".van-field__clear", ".van-rate__item", "[data-press-feedback]"
].join(", ");
var INACTIVE_CONTROLS = [
  // 遮罩也是可点击区域，但必须始终铺满屏幕
  ".van-overlay", ":disabled", "[aria-disabled='true']", "[aria-readonly='true']", ".van-button--disabled",
  ".van-button--loading", ".van-rate--readonly", ".van-rate--disabled", ".van-tab--disabled"
].join(", ");
var WEB_VIBRATION_MS = 10;
var pressedControl = null;
var pressedPointerId = null;

/* 从事件目标向上找到最近的可用控件，避免嵌套按钮反馈两次 */
function findPressControl(target) {
  if (!(target instanceof Element)) {
    return null;
  }
  var control = target.closest(PRESS_CONTROLS);
  if (!control) {
    return null;
  }
  if (control.closest(INACTIVE_CONTROLS)) {
    return null;
  }
  return control;
}

/* 指针按下时显示反馈，只跟踪主指和鼠标左键 */
function handleControlPress(event) {
  if (!event.isPrimary || event.button !== 0) {
    return;
  }
  var control = findPressControl(event.target);
  if (!control) {
    return;
  }
  clearControlPress();
  pressedControl = control;
  pressedPointerId = event.pointerId;
  pressedControl.classList.add("is-pressed");
}

/* 清除按压样式，供抬手、滚动取消和窗口失焦时使用 */
function clearControlPress() {
  if (pressedControl) {
    pressedControl.classList.remove("is-pressed");
  }
  pressedControl = null;
  pressedPointerId = null;
}

/* 结束当前指针的按压，其他手指抬起时不会清除它 */
function handleControlRelease(event) {
  if (event.pointerId === pressedPointerId) {
    clearControlPress();
  }
}

/* 拖离按钮时恢复样式，防止滑动列表时按钮一直呈按下状态 */
function handleControlMove(event) {
  if (event.pointerId !== pressedPointerId) {
    return;
  }
  var target = document.elementFromPoint(event.clientX, event.clientY);
  if (!pressedControl.contains(target)) {
    clearControlPress();
  }
}

/* 原生振动不可用时，保留按钮的视觉反馈 */
function keepVisualFeedback() {
}

/* 用户真正点中控件后才振动，滚动、键盘和脚本点击不触发 */
function handleControlClick(event) {
  var isPointerClick = event.isTrusted && event.detail > 0;
  if (!isPointerClick) {
    return;
  }
  var target = event.target;
  var control = findPressControl(target);
  if (!control || target.matches("input[type='file']")) {
    return;
  }
  var bridge = getAndroidBridge();
  if (bridge && bridge.isPluginAvailable("Haptics")) {
    var feedback = bridge.Plugins.Haptics.impact({ style: "LIGHT" });
    feedback.catch(keepVisualFeedback);
    return;
  }
  if (typeof navigator.vibrate === "function") {
    navigator.vibrate(WEB_VIBRATION_MS);
  }
}

/* 在页面上统一监听，弹层和后添加的控件也会收到反馈 */
function startPressFeedback() {
  document.addEventListener("pointerdown", handleControlPress, true);
  document.addEventListener("pointermove", handleControlMove, true);
  document.addEventListener("pointerup", handleControlRelease, true);
  document.addEventListener("pointercancel", handleControlRelease, true);
  document.addEventListener("click", handleControlClick, true);
  window.addEventListener("blur", clearControlPress);
}

/* 页面卸载时解除按压监听，避免旧页面继续响应点击 */
function stopPressFeedback() {
  document.removeEventListener("pointerdown", handleControlPress, true);
  document.removeEventListener("pointermove", handleControlMove, true);
  document.removeEventListener("pointerup", handleControlRelease, true);
  document.removeEventListener("pointercancel", handleControlRelease, true);
  document.removeEventListener("click", handleControlClick, true);
  window.removeEventListener("blur", clearControlPress);
  clearControlPress();
}
