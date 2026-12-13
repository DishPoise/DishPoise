/* 在隔离页面模拟安卓权限返回值，不修改电脑或手机的设置 */
const assert = require("node:assert/strict");

/* 记录系统弹窗和设置跳转次数，方便检查是否重复打扰用户 */
function mockReminderAccess() {
  var state = {
    permission: "prompt-with-rationale",
    enabled: false,
    exact: "denied",
    requests: 0,
    settings: 0,
    alarmPages: 0,
    scheduled: []
  };
  window.reminderTest = state;

  /* 指定当前测试页面使用 Android 桥接 */
  function platform() {
    return "android";
  }

  /* 本场景只用通知和通知设置两个插件 */
  function available(name) {
    return name === "LocalNotifications" || name === "ReminderSettings";
  }

  /* 读取通知运行时权限 */
  function permission() {
    return { display: state.permission };
  }

  /* 用户首次重新申请成功 */
  function request() {
    state.requests = state.requests + 1;
    state.enabled = true;
    state.permission = "granted";
    return permission();
  }

  /* 检查通知类别是否单独关闭 */
  function status() {
    var blocked = state.permission === "granted" && !state.enabled;
    return { enabled: state.enabled, channelBlocked: blocked };
  }

  /* 模拟用户设置好通知后回到应用 */
  function openSettings() {
    state.settings = state.settings + 1;
    if (state.unchanged) {
      return { enabled: true };
    }
    state.enabled = true;
    state.permission = "granted";
    return status();
  }

  /* 读取闹钟和提醒开关 */
  function alarm() {
    return { exact_alarm: state.exact };
  }

  /* 模拟用户允许准时提醒 */
  function allowAlarm() {
    state.alarmPages = state.alarmPages + 1;
    if (state.unchanged) {
      return { exact_alarm: "granted" };
    }
    state.exact = "granted";
    return alarm();
  }

  /* 只记录通知类型，不向真实设备安排任务 */
  function schedule(options) {
    state.scheduled.push(options.notifications[0].isExactNotification);
  }

  window.Capacitor = {
    getPlatform: platform,
    isPluginAvailable: available,
    Plugins: {
      ReminderSettings: { status: status, open: openSettings },
      LocalNotifications: {
        checkPermissions: permission,
        requestPermissions: request,
        checkExactNotificationSetting: alarm,
        changeExactNotificationSetting: allowAlarm,
        schedule: schedule
      }
    }
  };
}

/* 两项任务同时开始，另一个任务在授权期间已被暂停 */
async function startReminders() {
  var end = Date.now() + 60000;
  var first = { id: 1, label: "煮面", status: "running", endsAt: end };
  var second = { id: 2, label: "焯青菜", status: "running", endsAt: end };
  var initial = scheduleReminder(first);
  var pending = scheduleReminder(second);
  second.status = "paused";
  await Promise.all([initial, pending]);
  return window.reminderTest;
}

/* 关闭一个通知类别，检查应用是否提供对应的设置入口 */
function requestDisabledChannel() {
  window.reminderTest.enabled = false;
  return allowNotifications("updates", true);
}

/* 模拟手机不再弹出系统通知授权框 */
function requestBlockedNotification() {
  window.reminderTest.permission = "denied";
  window.reminderTest.enabled = false;
  return timerAccess(true);
}

/* 用户恢复授权后已结束的任务不应再次提醒 */
async function readReminderState() {
  var timer = { id: 3, status: "running", endsAt: Date.now() - 1 };
  await scheduleReminder(timer);
  return window.reminderTest;
}

/* 模拟系统设置页已经关掉，但闹钟和通知开关没有真的生效 */
function unchangedSettings(kind) {
  window.reminderTest.unchanged = true;
  if (kind === "timer") {
    window.reminderTest.exact = "denied";
    return timerAccess(true);
  }
  window.reminderTest.permission = "denied";
  window.reminderTest.enabled = false;
  return timerAccess(true);
}

/* 依次验证主动申请、普通通知、取消、跳转设置和准时提醒 */
async function verifyPermissions(page) {
  await page.evaluate(mockReminderAccess);
  var dialog = page.locator(".van-dialog");
  var initial = page.evaluate(startReminders);
  await dialog.getByText("用普通提醒").click();
  var state = await initial;
  assert.equal(state.requests, 1);
  assert.deepEqual(state.scheduled, [false]);
  var retry = page.evaluate(requestDisabledChannel);
  await dialog.getByText("暂不开启").click();
  assert.equal(await retry, false);
  var restore = page.evaluate(requestBlockedNotification);
  await dialog.getByText("去设置").click();
  await dialog.getByText("准时提醒", { exact: true }).waitFor();
  await dialog.getByText("去设置").click();
  assert.deepEqual(await restore, { enabled: true, exact: true });
  state = await page.evaluate(readReminderState);
  assert.equal(state.settings, 1);
  assert.equal(state.alarmPages, 1);
  assert.deepEqual(state.scheduled, [false]);
  var alarmOff = page.evaluate(unchangedSettings, "timer");
  await dialog.getByText("准时提醒", { exact: true }).waitFor();
  await dialog.getByText("去设置").click();
  assert.deepEqual(await alarmOff, { enabled: true, exact: false });
  var notifyOff = page.evaluate(unchangedSettings, "notifications");
  await dialog.getByText("开启通知", { exact: true }).waitFor();
  await dialog.getByText("去设置").click();
  assert.deepEqual(await notifyOff, { enabled: false, exact: false });
  await page.reload();
}

module.exports = verifyPermissions;
