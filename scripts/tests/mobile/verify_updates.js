/* 在隔离的浏览器里模拟 Android 返回值，验证界面中的授权和取消流程 */
const assert = require("node:assert/strict");

/* 每次刷新都从已安装的旧版开始，不连接真实发布服务 */
function mockAndroidUpdates() {
  var progress = null;
  var rejectDownload = null;
  var downloads = 0;
  var needsPermission = true;
  window.updateTest = {
    installed: 0,
    automatic: localStorage.getItem("mock_automatic") !== "off",
    reminder: localStorage.getItem("mock_background") === "on",
    reminderState: "READY",
    checks: 0,
    statusReads: 0
  };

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
    var state = window.updateTest;
    state.statusReads = state.statusReads + 1;
    return {
      version: "1.3.0",
      automatic: state.automatic,
      background: state.reminder,
      reminderState: state.reminderState,
      needsPermission: needsPermission
    };
  }

  /* 只有发现新版时才提供下载信息 */
  function check() {
    window.updateTest.checks = window.updateTest.checks + 1;
    if (localStorage.getItem("mock_unavailable")) {
      throw new Error("测试网络中断");
    }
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
    if (!window.updateTest.permissionPageSeen) {
      window.updateTest.permissionPageSeen = true;
      return;
    }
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
    if (options.enabled) {
      localStorage.setItem("mock_background", "on");
    } else {
      localStorage.setItem("mock_background", "off");
    }
    return { background: options.enabled, reminderState: window.updateTest.reminderState };
  }

  /* 模拟手机保存总开关，同时停止已开启的后台任务 */
  function setAutomatic(options) {
    window.updateTest.automatic = options.enabled;
    if (options.enabled) {
      localStorage.setItem("mock_automatic", "on");
    } else {
      localStorage.setItem("mock_automatic", "off");
      reminders({ enabled: false });
    }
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
        setAutomatic: setAutomatic,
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

/* 触发两次返回前台，确保系统授权页和普通应用切换不会触发重复检查 */
async function resumeTwice() {
  var app = document.querySelector("#app")._vnode.component.proxy;
  await app.resumeUpdates();
  await app.resumeUpdates();
  return window.updateTest;
}

/* 模拟后台任务在系统重启后暂时不可用 */
async function changeSystemState(state) {
  window.updateTest.reminderState = state;
  var app = document.querySelector("#app")._vnode.component.proxy;
  await app.resumeUpdates();
}

/* 用户已手动关闭时，迟到的旧状态不能把开关改回开启 */
async function delayedResume() {
  var app = document.querySelector("#app")._vnode.component.proxy;
  var plugin = window.Capacitor.Plugins.DishUpdates;
  var original = plugin.status;
  var saved = original();
  var finish;

  /* 留到操作完成后再返回之前的状态 */
  function hold(resolve) {
    finish = resolve;
  }

  /* 模拟手机从授权页回到应用时读取状态较慢 */
  function slowStatus() {
    return new Promise(hold);
  }

  plugin.status = slowStatus;
  try {
    var pending = app.resumeUpdates();
    await app.changeReminders(false);
    finish(saved);
    await pending;
    return app.backgroundUpdates;
  } finally {
    plugin.status = original;
  }
}

/* 重启后系统受限、恢复授权和主动关闭三种情况应能区分 */
async function verifyReminderRecovery(page, sheet) {
  await page.reload();
  await page.locator(".update-line").waitFor({ state: "attached" });
  await page.locator(".van-tabbar-item").filter({ hasText: "我的" }).click();
  await page.getByLabel("个人信息设置", { exact: true }).click();
  await page.locator(".update-line button").click();
  var toggle = sheet.getByLabel("后台更新提醒");
  await toggle.waitFor();
  assert.equal(await toggle.getAttribute("aria-checked"), "true");
  await page.evaluate(changeSystemState, "UNAVAILABLE");
  await sheet.getByText(/系统暂未安排/).waitFor();
  assert.equal(await toggle.getAttribute("aria-checked"), "true");
  await page.evaluate(changeSystemState, "RESTRICTED");
  await sheet.getByText(/后台运行受限/).waitFor();
  await page.evaluate(changeSystemState, "NOTIFICATIONS_BLOCKED");
  await sheet.getByText(/系统通知已关闭/).waitFor();
  assert.equal(await toggle.getAttribute("aria-checked"), "true");
  await page.evaluate(changeSystemState, "READY");
  assert.equal(await sheet.getByText(/系统通知已关闭/).count(), 0);
  assert.equal(await page.evaluate(delayedResume), false);
  await toggle.click();
  assert.equal(await toggle.getAttribute("aria-checked"), "true");
}

/* 检查关闭后重启的状态、手动检查和恢复默认启动检查 */
async function verifyStartupSwitch(page, sheet) {
  var automatic = sheet.getByLabel("启动时检查更新");
  assert.equal(await automatic.getAttribute("aria-checked"), "true");
  var before = await page.evaluate(resumeTwice);
  assert.equal(before.checks, 1);
  assert.equal(before.reminder, true);
  await automatic.click();
  await sheet.getByText(/仅手动检查/).waitFor();
  var disabled = await page.evaluate(updateActions);
  assert.equal(disabled.reminder, false);
  assert.equal(disabled.automatic, false);

  await page.reload();
  await page.locator(".update-line").waitFor({ state: "attached" });
  await page.locator(".van-tabbar-item").filter({ hasText: "我的" }).click();
  await page.getByLabel("个人信息设置", { exact: true }).click();
  await page.locator(".update-line button").click();
  assert.equal(await automatic.getAttribute("aria-checked"), "false");
  var restarted = await page.evaluate(resumeTwice);
  assert.ok(restarted.statusReads >= 3);
  assert.equal(restarted.checks, 0);
  assert.equal(await page.locator(".update-banner").count(), 0);
  await sheet.getByText("立即检查", { exact: true }).click();
  await sheet.getByText("已是最新版本").waitFor();
  var manual = await page.evaluate(updateActions);
  assert.equal(manual.checks, 1);
  assert.equal(manual.automatic, false);

  await automatic.click();
  await sheet.getByLabel("后台更新提醒").waitFor();
  await page.reload();
  await page.locator(".update-line").waitFor({ state: "attached" });
  var restored = await page.evaluate(resumeTwice);
  assert.equal(restored.automatic, true);
  assert.equal(restored.reminder, false);
  assert.equal(restored.checks, 1);
}

/* 模拟两条更新线路都断开，保持其他页面的网络条件不变 */
function loseUpdateAccess() {
  localStorage.setItem("mock_unavailable", "yes");
}

/* 手机恢复网络时，系统可能连续发来多个事件 */
function reconnectUpdates() {
  localStorage.removeItem("mock_unavailable");
  window.dispatchEvent(new Event("online"));
  window.dispatchEvent(new Event("online"));
}

/* 核对静默失败、上次成功记录、手动报错与联网重试 */
async function verifyRecovery(page, sheet) {
  await page.evaluate(loseUpdateAccess);
  await page.reload();
  await page.locator(".update-line").waitFor({ state: "attached" });
  assert.equal((await page.evaluate(updateActions)).checks, 1);
  assert.equal(await page.locator(".update-banner").count(), 0);
  assert.equal(await sheet.isVisible(), false);
  await page.locator(".van-tabbar-item").filter({ hasText: "我的" }).click();
  await page.getByLabel("个人信息设置", { exact: true }).click();
  await page.locator(".update-line button").click();
  await sheet.getByText("联网后会自动重试").waitFor();
  await sheet.getByText(/上次检查于/).waitFor();
  await sheet.getByText("重新检查").click();
  await sheet.getByText("暂时无法检查更新，请联网后重试").waitFor();
  await page.evaluate(reconnectUpdates);
  await sheet.getByText("已是最新版本").waitFor();
  assert.equal((await page.evaluate(updateActions)).checks, 3);
  await page.evaluate(loseUpdateAccess);
  await sheet.getByText("重新检查").click();
  await sheet.getByText("暂时无法检查更新，请联网后重试").waitFor();
  await sheet.getByLabel("启动时检查更新").click();
  await sheet.getByText(/仅手动检查/).waitFor();
  await page.evaluate(reconnectUpdates);
  assert.equal((await page.evaluate(updateActions)).checks, 4);
}

/* 从首页提示进入更新页，验证稍后提醒、取消、授权和确认安装 */
async function checkUpdatePage(page) {
  await page.addInitScript(mockAndroidUpdates);
  await page.reload();
  await page.locator(".update-banner").getByText("稍后").click();
  var initial = await page.evaluate(resumeTwice);
  assert.equal(initial.automatic, true);
  assert.equal(initial.checks, 1);
  assert.equal(initial.reminder, false);
  await page.reload();
  await page.waitForSelector(".update-line", { state: "attached" });
  assert.equal(await page.locator(".update-banner").count(), 0);
  await page.locator(".van-tabbar-item").filter({ hasText: "我的" }).click();
  await page.getByLabel("个人信息设置", { exact: true }).click();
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
  await sheet.getByText("安装来源权限仍未开启，安装包已保留").waitFor();
  assert.equal((await page.evaluate(updateActions)).installed, 0);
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
  await page.locator(".van-tabbar-item").filter({ hasText: "我的" }).click();
  await page.getByLabel("个人信息设置", { exact: true }).click();
  await page.locator(".update-line button").click();
  await sheet.getByText("已是最新版本").waitFor();
  await verifyReminderRecovery(page, sheet);
  await verifyStartupSwitch(page, sheet);
  await verifyRecovery(page, sheet);
}

module.exports = checkUpdatePage;
