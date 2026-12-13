/* 每道菜的每一步独立计时，返回前台后按结束时刻校正剩余时间 */
var TIMER_TICK_MS = 1000;
var MINUTE_MS = 60 * TIMER_TICK_MS;
var MAX_ACTIVE_TIMERS = 12;
var TIMER_NOTICE_LIMIT = 2000000000;

/* 顶栏和个人设置都按设备的本地时间显示到分钟 */
function formatLocalTime(date) {
  var hours = String(date.getHours()).padStart(2, "0");
  var minutes = String(date.getMinutes()).padStart(2, "0");
  return hours + ":" + minutes;
}

/*
 * 把长计时显示为时、分、秒，短计时显示为分、秒
 * 参数 seconds 为剩余秒数
 * 返回计时器显示文字
 */
function formatClockSeconds(seconds) {
  var safeSeconds = seconds;
  if (safeSeconds < 0) {
    safeSeconds = 0;
  }
  var hours = Math.floor(safeSeconds / 3600);
  var mins = Math.floor(safeSeconds / 60) % 60;
  var secs = safeSeconds % 60;
  var minText = String(mins);
  var secText = String(secs);
  if (mins < 10) {
    minText = "0" + minText;
  }
  if (secs < 10) {
    secText = "0" + secText;
  }
  if (hours > 0) {
    return hours + ":" + minText + ":" + secText;
  }
  return minText + ":" + secText;
}

/*
 * 用 Web Audio API 播放两声出锅提示音
 */
function playTimerFinishChime() {
  var AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    return;
  }
  try {
    var audioCtx = new AudioCtx();
    var now = audioCtx.currentTime;

    var firstOsc = audioCtx.createOscillator();
    var firstGain = audioCtx.createGain();
    firstOsc.type = "sine";
    firstOsc.frequency.setValueAtTime(660, now);
    firstGain.gain.setValueAtTime(0.12, now);
    firstGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    firstOsc.connect(firstGain);
    firstGain.connect(audioCtx.destination);
    firstOsc.start(now);
    firstOsc.stop(now + 0.36);

    var secondOsc = audioCtx.createOscillator();
    var secondGain = audioCtx.createGain();
    secondOsc.type = "sine";
    secondOsc.frequency.setValueAtTime(880, now + 0.22);
    secondGain.gain.setValueAtTime(0.14, now + 0.22);
    secondGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    secondOsc.connect(secondGain);
    secondGain.connect(audioCtx.destination);
    secondOsc.start(now + 0.22);
    secondOsc.stop(now + 0.74);
  } catch (audioError) {
    /* 浏览器未解锁音频策略时静默降级为界面提醒 */
  }
}

/* 从保存的结束时间恢复进度，暂停中的计时器保持原有秒数 */
function restoreTimers() {
  var stored = readStoredJson(KITCHEN_KEYS.timers);
  if (!Array.isArray(stored)) {
    return [];
  }
  for (var index = 0; index < stored.length; index = index + 1) {
    advanceTimer(stored[index], Date.now());
  }
  return stored;
}

/* 只有首次跨过结束时间才返回真，避免多次提醒 */
function advanceTimer(timer, now) {
  if (timer.status !== "running") {
    return false;
  }
  var seconds = Math.ceil((timer.endsAt - now) / TIMER_TICK_MS);
  timer.remainingSeconds = Math.max(0, seconds);
  if (timer.remainingSeconds === 0) {
    timer.status = "finished";
    return true;
  }
  return false;
}

/* 根据菜谱编号和步骤查找对应的任务 */
function findStepTimer(timers, recipeId, stepIndex) {
  for (var index = 0; index < timers.length; index = index + 1) {
    var timer = timers[index];
    if (timer.recipeId === recipeId && timer.stepIndex === stepIndex) {
      return timer;
    }
  }
  return null;
}

/* 生成一个手机通知编号，同一时刻开启多个任务也不会互相覆盖 */
function nextNotificationId(timers) {
  var id = Date.now() % TIMER_NOTICE_LIMIT;
  var used = new Set();
  for (var index = 0; index < timers.length; index = index + 1) {
    used.add(timers[index].id);
  }
  while (used.has(id)) {
    id = id + 1;
  }
  return id;
}

/* 为有时间要求的步骤创建一条可保存的计时记录 */
function createStepTimer(recipe, stepIndex, timers) {
  var step = recipe.steps[stepIndex];
  return {
    id: nextNotificationId(timers),
    recipeId: recipe.id,
    stepIndex: stepIndex,
    label: recipe.name + " · " + step.title,
    totalSeconds: step.timerSeconds,
    remainingSeconds: step.timerSeconds,
    endsAt: Date.now() + step.timerSeconds * TIMER_TICK_MS,
    status: "running"
  };
}

/* 只在 Android 安装包里访问本地通知插件 */
function notificationPlugin() {
  var bridge = getAndroidBridge();
  if (bridge && bridge.isPluginAvailable("LocalNotifications")) {
    return bridge.Plugins.LocalNotifications;
  }
  return null;
}

/* 只有开启计时后才请求通知权限，权限被拒时保留前台提醒 */
async function scheduleReminder(timer, access) {
  var plugin = notificationPlugin();
  if (!plugin) {
    return;
  }
  var end = timer.endsAt;
  try {
    if (!access) {
      access = await timerAccess(false);
    }
    if (!access.enabled) {
      vant.showToast("前台计时中，可在计时任务里开启锁屏提醒");
      return;
    }
    if (timer.status !== "running" || timer.endsAt !== end || end <= Date.now()) {
      return;
    }
    var notice = {
      id: timer.id, title: "饭事有谱 · 时间到", body: timer.label,
      isExactNotification: access.exact,
      schedule: { at: new Date(end), allowWhileIdle: true }
    };
    await plugin.schedule({ notifications: [notice] });
    return true;
  } catch (error) {
    vant.showToast("系统通知不可用，请保持页面在前台");
    return false;
  }
}

/* 暂停或移除任务时也要撤销手机系统中的提醒 */
async function cancelReminder(timer) {
  var plugin = notificationPlugin();
  if (plugin) {
    try {
      await plugin.cancel({ notifications: [{ id: timer.id }] });
    } catch (error) {
      vant.showToast("原定的系统提醒可能仍会响起");
    }
  }
}
