/* 手机只接收已发布的版本，前台提示和系统后台提醒分别控制 */
function createUpdateView() {
  var reminderDelay = 24 * 60 * 60 * 1000;
  var laterKey = "dishpoise_update_later";
  var releasePage = "https://github.com/Windy-Field/DishPoise/releases/latest";
  var startupPending = true;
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
      updateProgress: 0,
      automaticUpdates: true,
      backgroundUpdates: false,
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
    if (progressListener) {
      progressListener.remove();
    }
  }

  /* 启动时检查一次。普通切回前台只读取本机状态，点更新通知时才再次检查 */
  async function resumeUpdates() {
    if (document.hidden || stopped || !plugin) {
      return;
    }
    try {
      var info = await plugin.status();
      if (stopped) {
        return;
      }
      this.installedVersion = info.version;
      if (!this.changingUpdates) {
        this.automaticUpdates = info.automatic !== false;
        this.backgroundUpdates = this.automaticUpdates && info.background;
      }
      this.installPermissionNeeded = info.needsPermission;
      var shouldCheck = startupPending || info.fromNotification;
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
        await this.checkUpdates();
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

  /* 网络异常不打断做菜，打开更新页后可查看状态和重试 */
  async function checkUpdates() {
    if (this.updateBusy || this.updatePhase === "ready") {
      return;
    }
    this.updatePhase = "checking";
    this.updateMessage = "";
    try {
      var next = await plugin.check();
      if (next && next.code) {
        this.updateRelease = next;
        this.updateDeferred = !this.updateOpen && isDeferred(next);
      } else {
        this.updateRelease = null;
        this.updateMessage = "已是最新版本";
      }
      this.updatePhase = "idle";
    } catch (error) {
      this.updatePhase = "idle";
      this.updateMessage = "暂时连不上 GitHub，稍后再试";
    }
  }

  /* 打开面板复用本次启动的结果，关闭自动提示后由用户点击按钮手动检查 */
  function openUpdatePage() {
    this.updateOpen = true;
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
    this.changingUpdates = true;
    try {
      await plugin.setAutomatic({ enabled: enabled });
      this.automaticUpdates = enabled;
      if (!enabled) {
        this.backgroundUpdates = false;
      } else if (!this.updateRelease) {
        this.checkUpdates();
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
          vant.showToast("未开启后台提醒，仍可手动检查更新");
          return;
        }
      }
      await plugin.reminders({ enabled: enabled });
      this.backgroundUpdates = enabled;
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
        return;
      }
      await plugin.install({ code: this.updateRelease.code });
    } catch (error) {
      this.updateMessage = error.message || "请重新下载或打开发布页";
      this.updatePhase = "idle";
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
