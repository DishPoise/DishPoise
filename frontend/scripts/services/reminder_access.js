/* 同一轮只展示一次授权流程，多锅同时计时共用结果 */
var timerPermissionRequest = null;
var timerPermissionAsked = false;

/* Android 可能只关闭了一个通知类别，系统设置能直接定位到对应开关 */
function reminderSettings() {
  var bridge = getAndroidBridge();
  if (bridge && bridge.isPluginAvailable("ReminderSettings")) {
    return bridge.Plugins.ReminderSettings;
  }
  return null;
}

/* 用户可以留在应用继续使用当前功能 */
async function confirmReminderSettings(title, message, cancelText) {
  try {
    await vant.showConfirmDialog({
      title: title,
      message: message,
      confirmButtonText: "去设置",
      cancelButtonText: cancelText
    });
    return true;
  } catch (cancelled) {
    return false;
  }
}

/* 首次请求和仍能再次询问时使用系统弹窗，系统不再询问时提供设置入口 */
async function allowNotifications(purpose, interactive) {
  var plugin = notificationPlugin();
  if (!plugin) {
    return false;
  }
  var permission = await plugin.checkPermissions();
  var canAsk = permission.display === "prompt" || permission.display === "prompt-with-rationale";
  if (interactive && canAsk) {
    // 重新读取系统状态，不能把弹窗关闭当作授权成功
    await plugin.requestPermissions();
    permission = await plugin.checkPermissions();
  }
  var settings = reminderSettings();
  if (!settings) {
    return permission.display === "granted";
  }
  var options = { purpose: purpose };
  var state = await settings.status(options);
  if (permission.display === "granted" && state.enabled === true) {
    return true;
  }
  if (!interactive) {
    return false;
  }
  var cancelText = "仅在前台计时";
  var message = "打开通知后，锁屏时也能收到下厨计时提醒";
  if (purpose === "updates") {
    cancelText = "暂不开启";
    message = "打开通知后，发布新版时手机可以收到提醒";
  }
  if (state.channelBlocked) {
    message = "应用通知已开，请在系统设置里允许这一类提醒";
  }
  var accepted = await confirmReminderSettings("开启通知", message, cancelText);
  if (!accepted) {
    return false;
  }
  await settings.open(options);
  return allowNotifications(purpose, false);
}

/* 精确闹钟是单独的系统开关，跳过时仍能安排普通通知 */
async function allowExactTimer(plugin, interactive) {
  try {
    var state = await plugin.checkExactNotificationSetting();
    if (state.exact_alarm === "granted") {
      return true;
    }
    if (!interactive) {
      return false;
    }
    var explanation = "允许「闹钟和提醒」能让锁屏计时更准，普通提醒可能延后";
    var accepted = await confirmReminderSettings("准时提醒", explanation, "用普通提醒");
    if (!accepted) {
      return false;
    }
    await plugin.changeExactNotificationSetting();
    var checked = await plugin.checkExactNotificationSetting();
    return checked.exact_alarm === "granted";
  } catch (error) {
    return false;
  }
}

/* 第一次开始计时自动申请，用户选择跳过后可在计时面板主动重试 */
async function checkTimerAccess(manual) {
  var interactive = manual || !timerPermissionAsked;
  timerPermissionAsked = true;
  var enabled = await allowNotifications("timer", interactive);
  if (!enabled) {
    return { enabled: false, exact: false };
  }
  var exact = await allowExactTimer(notificationPlugin(), interactive);
  // 系统设置里可以同时改动通知和闹钟，返回后再确认通知没有被关掉
  var stillAllowed = await allowNotifications("timer", false);
  return { enabled: stillAllowed, exact: stillAllowed && exact };
}

/* 等待系统授权时不重复打开弹窗 */
async function timerAccess(manual) {
  if (timerPermissionRequest) {
    return timerPermissionRequest;
  }
  timerPermissionRequest = checkTimerAccess(manual);
  try {
    return await timerPermissionRequest;
  } finally {
    timerPermissionRequest = null;
  }
}
