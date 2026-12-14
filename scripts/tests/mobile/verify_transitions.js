const assert = require("node:assert/strict");
// 浏览器会把位移换算成小数像素，允许不足一个像素的舍入误差
const pixelTolerance = 0.1;

/* 等抽屉停稳再模拟点外侧，排除打开时的位移 */
function panelReady() {
  const sheet = document.querySelector(".profile-sheet");
  return sheet.offsetHeight > 0 && sheet.getAnimations().length === 0;
}

/* 点击遮罩前记下尺寸，逐帧检查收起时的内容和位置 */
function trackSheet() {
  const sheet = document.querySelector(".profile-sheet");
  const frames = [];
  window.sheetFrames = frames;

  /* 记录最后一帧可见画面，隐藏后停止采样 */
  function recordFrame() {
    const box = sheet.getBoundingClientRect();
    if (box.height === 0) {
      return;
    }
    frames.push({ top: box.top, height: box.height, width: box.width });
    requestAnimationFrame(recordFrame);
  }
  recordFrame();
}

/* 只把用于比对的尺寸传回测试程序 */
function readFrames() {
  return window.sheetFrames;
}

/* 普通模式下抽屉应该整块向下滑，关闭动效后也应及时释放表单 */
async function checkDismiss(page, reduced) {
  const sheet = page.locator(".profile-sheet");
  await page.getByLabel("个人信息设置", { exact: true }).click();
  await sheet.getByText("个人资料与厨房", { exact: true }).click();
  await sheet.locator(".profile-settings-view").waitFor();
  await page.waitForFunction(panelReady);
  await page.evaluate(trackSheet);
  await page.touchscreen.tap(20, 24);
  await sheet.waitFor({ state: "hidden" });
  await sheet.locator(".profile-settings-view").waitFor({ state: "detached" });
  const frames = await page.evaluate(readFrames);
  const start = frames[0];
  let lastTop = start.top;
  for (const frame of frames) {
    assert.ok(Math.abs(frame.height - start.height) < pixelTolerance, "关闭时抽屉高度突变");
    assert.ok(Math.abs(frame.width - start.width) < pixelTolerance, "关闭时抽屉宽度突变");
    assert.ok(frame.top >= lastTop - pixelTolerance, "抽屉在收起时往回跳了");
    lastTop = frame.top;
  }
  if (reduced) {
    for (const frame of frames) {
      assert.ok(frame.top === start.top || frame.top >= start.top + start.height - pixelTolerance);
    }
  } else {
    assert.ok(lastTop > start.top + start.height / 2, "抽屉消失前应滑出至少一半");
  }
}

/* 使用相同的触屏操作对比正常动画和系统减少动态效果两种情况 */
async function verifyTransitions(browser, serveLocal, loaded) {
  const page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(7500);
  await page.route("**/*", serveLocal);
  await page.goto("http://localhost/index.html");
  await page.waitForFunction(loaded);
  await page.locator(".van-tabbar-item").last().click();
  await checkDismiss(page, false);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await checkDismiss(page, true);
  await page.close();
}

module.exports = verifyTransitions;
