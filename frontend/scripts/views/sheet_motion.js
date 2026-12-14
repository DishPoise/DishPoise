/* 同一个抽屉换内容时只调整高度，进出屏幕仍由 Vant 负责 */
var SHEET_RESIZE = { duration: 220, easing: "cubic-bezier(0.22, 0.75, 0.25, 1)" };
var sheetAnimations = new WeakMap();

/* 指令接收当前子页名，关闭时传入 false，普通的表单输入不触发布局测量 */
function changeSheetContent(body, binding) {
  if (binding.value === binding.oldValue) {
    return;
  }
  var sheet = body.closest(".van-popup");
  if (!sheet || !sheet.animate) {
    return;
  }
  var previous = sheetAnimations.get(sheet);
  if (!binding.value) {
    // 刚切到长表单就关闭时，从手指点下时的高度滑出
    if (previous && previous.playState === "running") {
      previous.pause();
    }
    return;
  }
  var oldHeight = sheet.getBoundingClientRect().height;
  if (previous) {
    previous.cancel();
    sheetAnimations.delete(sheet);
  }
  if (!binding.oldValue || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }
  Vue.nextTick(resizeSheet);

  /* 等新内容排好后读一次自然高度，动画结束后让键盘和横竖屏变化正常调整布局 */
  function resizeSheet() {
    var newHeight = sheet.getBoundingClientRect().height;
    if (!oldHeight || !newHeight || newHeight === oldHeight) {
      return;
    }
    var frames = [{ height: oldHeight + "px" }, { height: newHeight + "px" }];
    var animation = sheet.animate(frames, SHEET_RESIZE);
    sheetAnimations.set(sheet, animation);
  }
}

var sheetMotion = { beforeUpdate: changeSheetContent };
