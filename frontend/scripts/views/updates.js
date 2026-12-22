/* 手机只接收已发布的版本，前台提示和系统后台提醒分别控制 */
function createUpdateView() {
  // 延后提醒一天。检查失败后切回前台至少间隔一分钟再试，网络恢复时可以立即重试
  var retryDelay = 60 * 1000;
  var lastCheckKey = "dishpoise_last_update_check";
  var reminderDelay = 24 * 60 * 60 * 1000;
  var laterKey = "dishpoise_update_later";
  var releasePage = "https://github.com/Windy-Field/DishPoise/releases/latest";
  // 系统暂时限制提醒时说明原因，保留用户主动选择的开关状态
  var reminderIssues = {
    NOTIFICATIONS_BLOCKED: "系统通知已关闭，请允许应用更新通知",
    RESTRICTED: "后台运行受限，请在系统电池设置中允许饭事有谱后台运行",
    UNAVAILABLE: "系统暂未安排后台检查，下次打开应用会重试"
  };
  var settingsRevision = 0;
  var startupPending = true;
  var retryPending = false;
  var retryAfter = 0;
  var progressListener = null;
  var plugin = null;
  var stopped = false;

  /* 网页和商店构建不显示直接安装入口 */
  function updateState() {
    return {
      updatesEnabled: false,
      updateOpen: false,
      installedVersion: "",
      updateRelease: null,
      updatePhase: "idle",
      updateMessage: "",
      updateHistory: "",
      updateProgress: 0,
      automaticUpdates: true,
      backgroundUpdates: false,
      reminderIssue: "",
      changingUpdates: false,
      installPermissionNeeded: false,
      releasePage: releasePage,
      updateDeferred: false
    };
  }

  /* 启动后获取本机版本，再检查远端 */
  async function mountUpdates() {
    var bridge = getAndroidBridge();
    if (!bridge || !bridge.isPluginAvailable("DishUpdates")) {
      return;
    }
    plugin = bridge.Plugins.DishUpdates;
    this.updatesEnabled = true;
    document.addEventListener("visibilitychange", this.resumeUpdates);
    window.addEventListener("online", this.retryUpdates);
    this.resumeUpdates();
    progressListener = await plugin.addListener("progress", this.showDownloadProgress);
    if (stopped) {
      progressListener.remove();
    }
  }

  /* 页面销毁时解除前台状态和下载进度监听 */
  function unmountUpdates() {
    stopped = true;
    document.removeEventListener("visibilitychange", this.resumeUpdates);
    window.removeEventListener("online", this.retryUpdates);
    if (progressListener) {
      progressListener.remove();
    }
  }

  /* 开关只显示用户选择，系统限制在开关下方单独说明 */
  function showReminderState(info) {
    this.backgroundUpdates = this.automaticUpdates && info.background === true;
    this.reminderIssue = "";
    if (this.backgroundUpdates) {
      this.reminderIssue = reminderIssues[info.reminderState] || "";
    }
  }

  /* 启动时检查版本，普通切回前台只恢复任务和读取本机状态 */
  async function resumeUpdates() {
    if (document.hidden || stopped || !plugin) {
      return;
    }
    try {
      // 从系统授权页回来时，旧请求可能比保存开关的请求更晚返回
      var revision = settingsRevision;
      var readingDuringChange = this.changingUpdates;
      var info = await plugin.status();
      if (stopped) {
        return;
      }
      this.installedVersion = info.version;
      if (!readingDuringChange && !this.changingUpdates && revision === settingsRevision) {
        this.automaticUpdates = info.automatic !== false;
        showReminderState.call(this, info);
      }
      this.installPermissionNeeded = info.needsPermission;
      var retryDue = retryPending && Date.now() >= retryAfter && navigator.onLine !== false;
      var shouldCheck = startupPending || info.fromNotification || retryDue;
      startupPending = false;
      if (!this.automaticUpdates) {
        return;
      }
      if (info.fromNotification) {
        this.updateOpen = true;
        this.updateDeferred = false;
      }
      if (this.updatePhase === "ready" || this.updateBusy) {
        return;
      }
      if (shouldCheck) {
        await this.checkUpdates(true);
      }
    } catch (error) {
      this.updateMessage = "读取更新设置失败，稍后可手动重试";
    }
  }

  /* 同一个版本可以暂缓一天，新版本仍然提示 */
  function isDeferred(release) {
    var saved = readStoredJson(laterKey);
    return Boolean(saved && saved.code === release.code && saved.until > Date.now());
  }

  /* 只有上一轮检查失败才监听这次恢复，不在用户关闭更新后偷偷联网 */
  function retryUpdates() {
    if (retryPending && !stopped && !document.hidden && this.automaticUpdates) {
      this.checkUpdates(true);
    }
  }

  /* 历史结果只用来解释上次检查时间，不凭旧清单启动下载或判断当前是最新版 */
  function lastUpdateHint(installed) {
    var saved = readStoredJson(lastCheckKey);
    if (!saved || saved.installed !== installed || !Number.isSafeInteger(saved.time)) {
      return "";
    }
    if (saved.time <= 0 || saved.time > Date.now()) {
      return "";
    }
    var hint = "上次检查于 " + new Date(saved.time).toLocaleString("zh-CN");
    if (typeof saved.version === "string" && /^\d+\.\d+\.\d+$/.test(saved.version)) {
      hint = hint + "，当时发现 " + saved.version;
    }
    return hint;
  }

  /*
   * 启动和联网重试由应用发起，手动检查由用户发起
   * 自动检查失败时不弹窗，用户进入更新页后仍能看到上次成功的时间和重试入口
   */
  async function checkUpdates(automatic) {
    if (stopped || this.updateBusy || this.updatePhase === "ready") {
      return;
    }
    retryPending = false;
    this.updateHistory = "";
    this.updatePhase = "checking";
    this.updateMessage = "";
    try {
      var next = await plugin.check();
      if (stopped || (automatic && !this.automaticUpdates)) {
        return;
      }
      var record = { installed: this.installedVersion, time: Date.now(), version: "" };
      if (next && next.code) {
        this.updateRelease = next;
        this.updateDeferred = !this.updateOpen && isDeferred(next);
        record.version = next.version;
      } else {
        this.updateRelease = null;
        this.updateMessage = "已是最新版本";
      }
      writeStoredJson(lastCheckKey, record);
    } catch (error) {
      retryPending = this.automaticUpdates;
      retryAfter = Date.now() + retryDelay;
      this.updateHistory = lastUpdateHint(this.installedVersion);
      this.updateRelease = null;
      if (!automatic || this.updateOpen) {
        this.updateMessage = "暂时无法检查更新，请联网后重试";
      }
    } finally {
      this.updatePhase = "idle";
    }
  }

  /* 打开面板复用本次启动的结果，关闭自动提示后由用户点击按钮手动检查 */
  function openUpdatePage() {
    this.updateOpen = true;
    if (retryPending && !this.updateMessage) {
      this.updateMessage = "联网后会自动重试";
    }
    this.updateDeferred = false;
  }

  /* 暂缓提示后仍然能从「我的」进入 */
  function remindLater() {
    if (this.updateRelease) {
      var until = Date.now() + reminderDelay;
      writeStoredJson(laterKey, { code: this.updateRelease.code, until: until });
      this.updateDeferred = true;
    }
    this.updateOpen = false;
  }

  /* 本机设置独立于登录账号，关闭后不再显示首页提示或安排后台检查 */
  async function changeAutomatic(enabled) {
    if (this.changingUpdates || this.automaticUpdates === enabled) {
      return;
    }
    settingsRevision = settingsRevision + 1;
    this.changingUpdates = true;
    try {
      await plugin.setAutomatic({ enabled: enabled });
      this.automaticUpdates = enabled;
      if (!enabled) {
        this.backgroundUpdates = false;
        this.reminderIssue = "";
        retryPending = false;
        this.updateMessage = "";
      } else if (!this.updateRelease) {
        this.checkUpdates(true);
      }
    } catch (error) {
      vant.showToast("未能保存自动更新提示设置，请重试");
    } finally {
      this.changingUpdates = false;
    }
  }

  /* 后台提醒由用户单独开启，关闭时同步撤销系统任务 */
  async function changeReminders(enabled) {
    if (this.changingUpdates || !this.automaticUpdates) {
      return;
    }
    settingsRevision = settingsRevision + 1;
    this.changingUpdates = true;
    try {
      if (enabled) {
        var notices = notificationPlugin();
        if (!notices) {
          vant.showToast("当前版本缺少通知功能");
          return;
        }
        var allowed = await allowNotifications("updates", true);
        if (!allowed) {
          vant.showToast("未获得通知权限，仍可手动检查更新");
          return;
        }
      }
      var saved = await plugin.reminders({ enabled: enabled });
      if (!saved || typeof saved.background !== "boolean") {
        saved = await plugin.status();
      }
      showReminderState.call(this, saved);
      if (enabled !== this.backgroundUpdates) {
        vant.showToast("未能保存后台提醒设置，请重试");
      }
    } catch (error) {
      vant.showToast("后台提醒设置失败，请检查系统通知设置");
    } finally {
      this.changingUpdates = false;
    }
  }

  /* 只有用户点下载后才传输 APK */
  async function downloadUpdate() {
    if (!this.updateRelease || this.updateBusy) {
      return;
    }
    this.updatePhase = "downloading";
    this.updateProgress = 0;
    this.updateMessage = "";
    try {
      var result = await plugin.download({ code: this.updateRelease.code });
      this.installPermissionNeeded = result.needsPermission;
      this.updatePhase = "ready";
    } catch (error) {
      this.updateMessage = error.message || "下载失败，请重试";
      this.updatePhase = "idle";
    }
  }

  /* 正在下载时才接收本次进度 */
  function showDownloadProgress(progress) {
    if (this.updatePhase === "downloading") {
      this.updateProgress = progress.percent;
    }
  }

  /* 原生端停止写入后再允许重新下载 */
  async function cancelDownload() {
    this.updatePhase = "cancelling";
    try {
      await plugin.cancel();
    } catch (error) {
      this.updatePhase = "downloading";
      this.updateMessage = "取消失败，请重试";
    }
  }

  /* 授权与安装分两次点击，系统确认页可随时取消 */
  async function installUpdate() {
    if (this.updatePhase !== "ready") {
      return;
    }
    this.updateMessage = "";
    try {
      var info = await plugin.status();
      this.installPermissionNeeded = info.needsPermission;
      if (info.needsPermission) {
        await plugin.permission();
        var checked = await plugin.status();
        this.installPermissionNeeded = checked.needsPermission;
        if (checked.needsPermission) {
          this.updateMessage = "安装来源权限仍未开启，安装包已保留";
        }
        return;
      }
      await plugin.install({ code: this.updateRelease.code });
    } catch (error) {
      this.updateMessage = error.message || "请重新下载或打开发布页";
      if (!this.installPermissionNeeded) {
        this.updatePhase = "idle";
      }
    }
  }

  /* 下载大小按手机常见的十进制 MB 显示 */
  function downloadSize() {
    if (!this.updateRelease) {
      return "";
    }
    return (this.updateRelease.bytes / 1000000).toFixed(1) + " MB";
  }

  /* 检查或下载进行中时防止重复请求 */
  function updateBusy() {
    return ["checking", "downloading", "cancelling"].includes(this.updatePhase);
  }

  return {
    data: updateState,
    mounted: mountUpdates,
    beforeUnmount: unmountUpdates,
    computed: {
      downloadSize: downloadSize,
      updateBusy: updateBusy
    },
    methods: {
      checkUpdates: checkUpdates,
      retryUpdates: retryUpdates,
      openUpdatePage: openUpdatePage,
      remindLater: remindLater,
      changeAutomatic: changeAutomatic,
      changeReminders: changeReminders,
      resumeUpdates: resumeUpdates,
      downloadUpdate: downloadUpdate,
      showDownloadProgress: showDownloadProgress,
      cancelDownload: cancelDownload,
      installUpdate: installUpdate
    }
  };
}
