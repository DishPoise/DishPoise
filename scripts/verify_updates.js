/* 在隔离的浏览器里模拟 Android 返回值，验证界面中的授权和取消流程 */
const assert = require("node:assert/strict");

/* 每次刷新都从已安装的旧版开始，不连接真实发布服务 */
function mockAndroidUpdates() {
  var progress = null;
  var rejectDownload = null;
  var downloads = 0;
  var needsPermission = true;
  window.updateTest = { installed: 0, reminder: false };

  /* Android 环境标识 */
  function platform() {
    return "android";
  }

  /* 本例仅使用更新和通知插件 */
  function available(name) {
    return name === "DishUpdates" || name === "LocalNotifications";
  }

  /* 保存进度处理函数 */
  function listen(eventName, listener) {
    progress = listener;
    return { remove: removeListener };
  }

  /* 测试结束时移除回调 */
  function removeListener() {
    progress = null;
  }

  /* 模拟手机当前版本和安装授权 */
  function status() {
    return { version: "1.3.0", background: window.updateTest.reminder, needsPermission: needsPermission };
  }

  /* 只有发现新版时才提供下载信息 */
  function check() {
    if (localStorage.getItem("mock_latest")) {
      return {};
    }
    return { version: "1.3.1", code: 7, notes: "改进分步计时和调料提示。", bytes: 47800000 };
  }

  /* 第一次传输停在一半，等待用户点击取消 */
  function pauseDownload(resolve, reject) {
    rejectDownload = reject;
    progress({ percent: 50 });
  }

  /* 第二次下载直接进入待安装状态 */
  function download() {
    downloads = downloads + 1;
    if (downloads === 1) {
      return new Promise(pauseDownload);
    }
    return { needsPermission: needsPermission };
  }

  /* 通知应用本次传输已停止 */
  function cancel() {
    rejectDownload(new Error("已取消下载"));
  }

  /* 模拟系统设置页授予权限后返回 */
  function permission() {
    needsPermission = false;
    document.dispatchEvent(new Event("visibilitychange"));
  }

  /* 记录进入系统安装器的次数 */
  function install() {
    window.updateTest.installed = window.updateTest.installed + 1;
  }

  /* 保存后台通知的开关状态 */
  function reminders(options) {
    window.updateTest.reminder = options.enabled;
  }

  /* 模拟通知权限已经授予 */
  function checkPermissions() {
    return { display: "granted" };
  }

  window.Capacitor = {
    getPlatform: platform,
    isPluginAvailable: available,
    Plugins: {
      DishUpdates: {
        addListener: listen,
        status: status,
        check: check,
        download: download,
        cancel: cancel,
        permission: permission,
        install: install,
        reminders: reminders
      },
      LocalNotifications: { checkPermissions: checkPermissions }
    }
  };
}

/* 读取测试设备的操作记录 */
function updateActions() {
  return window.updateTest;
}

/* 模拟已经成功安装最新版 */
function useLatestVersion() {
  localStorage.setItem("mock_latest", "yes");
}

/* 从首页提示进入更新页，验证稍后提醒、取消、授权和确认安装 */
async function checkUpdatePage(page) {
  await page.addInitScript(mockAndroidUpdates);
  await page.reload();
  await page.locator(".update-banner").getByText("稍后").click();
  await page.reload();
  await page.waitForSelector(".update-line", { state: "attached" });
  assert.equal(await page.locator(".update-banner").count(), 0);
  await page.locator(".van-tabbar-item").nth(3).click();
  await page.locator(".update-line button").click();
  const sheet = page.locator(".update-sheet");
  const download = sheet.getByText("下载更新 · 47.8 MB");
  await sheet.getByLabel("后台更新提醒").click();
  await download.click();
  await sheet.getByText("下载中 50%", { exact: false }).waitFor();
  await sheet.getByText("取消下载").click();
  await sheet.getByText("已取消下载").waitFor();
  await download.click();
  await sheet.getByText("去系统设置").click();
  await sheet.getByText("继续安装").waitFor();
  const before = await page.evaluate(updateActions);
  assert.equal(before.reminder, true);
  assert.equal(before.installed, 0);
  await sheet.getByText("继续安装").click();
  const after = await page.evaluate(updateActions);
  assert.equal(after.installed, 1);
  await page.evaluate(useLatestVersion);
  await page.reload();
  await page.locator(".van-tabbar-item").nth(3).click();
  await page.locator(".update-line button").click();
  await sheet.getByText("已是最新版本").waitFor();
}

module.exports = checkUpdatePage;
