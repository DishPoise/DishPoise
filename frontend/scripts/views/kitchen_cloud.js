/* 账号切换、网络恢复和手动同步共用同一个厨房会话 */
function createKitchenSyncView() {
  var session = null;
  var timer = null;
  var lastCheck = 0;

  /* 开启前仍然使用访客厨房 */
  function createSyncState() {
    return {
      capacity: null,
      kitchenEnabled: false,
      kitchenBusy: false,
      kitchenPaused: false,
      kitchenConflict: false,
      kitchenBlocked: false,
      kitchenMessage: ""
    };
  }

  /* 用账号缓存重建页面，不触发保存操作 */
  function renderKitchen() {
    var cache = session.cache;
    if (cache.expanded === true) {
      applyKitchenExtras(this, cache.local, !this.extrasEnabled);
      this.extrasEnabled = true;
    }
    this.capacity = kitchenCapacity(cache);
    this.savedRecipeIds = clonePlainData(cache.local.saved);
    this.cookHistory = clonePlainData(cache.local.history);
    this.userTasteProfile = clonePlainData(cache.local.taste);
    var recipes = cache.local.recipes.concat(cache.builtins);
    this.recipes = clonePlainData(recipes);
    if (!this.activeRecipe && recipes.length) {
      this.activeRecipeId = recipes[0].id;
      this.currentStepIndex = 0;
    }
  }

  /* 取消旧账号的延迟请求，切回未动过的访客数据 */
  function leaveKitchen() {
    window.clearTimeout(timer);
    if (activeKitchen) {
      if (this.extrasEnabled) {
        applyKitchenExtras(this, deviceKitchenExtras(), true);
        this.extrasEnabled = false;
      }
      activeKitchen = null;
      this.savedRecipeIds = loadBookmarkedIds();
      this.cookHistory = loadCookHistoryRecords();
      this.userTasteProfile = loadUserTasteProfile();
      this.recipes = loadUserRecipesList();
      this.activeRecipeId = this.recipes[0].id;
      this.currentStepIndex = 0;
      this.tasteDraft = null;
      this.showEditorPopup = false;
    }
    session = null;
    Object.assign(this, createSyncState());
  }

  /* 重新登录只打开当前用户自己的缓存，首次登录等待用户选择 */
  function joinKitchen(owner, api) {
    this.leaveKitchen();
    if (!owner) {
      return;
    }
    var key = KITCHEN_SYNC.key + owner;
    session = {
      key: key,
      owner: owner,
      api: api,
      cache: null,
      conflictRevision: null,
      changed: this.queueKitchen,
      failed: this.kitchenSaveFailed,
      render: this.renderKitchen
    };
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) {
        return;
      }
      var cache = JSON.parse(raw);
      if (!validKitchen(cache.local) || !validKitchen(cache.base) || !Array.isArray(cache.builtins)) {
        throw new Error("format");
      }
      // 只更新本机缓存里内容仍与旧版相同的招牌菜，保留用户改动
      if (upgradeOriginalDishes(cache.builtins)) {
        storeKitchen(session, cache);
      }
      session.cache = cache;
      this.openSyncedKitchen();
    } catch (error) {
      this.kitchenBlocked = true;
      this.kitchenMessage = "暂时无法打开厨房，请重试";
    }
  }

  /* 登录恢复或初次创建后，先让用户看到本机内容 */
  function openSyncedKitchen() {
    activeKitchen = session;
    this.kitchenEnabled = true;
    this.kitchenPaused = session.cache.paused;
    this.tasteDraft = null;
    this.renderKitchen();
    this.syncKitchenNow();
  }

  /* 明确选择后才复制访客资料，退出登录后仍可使用原件 */
  function enableKitchen(includeGuest) {
    if (!session || this.kitchenEnabled || this.kitchenBlocked) {
      return;
    }
    var cache = startKitchenCache(this, includeGuest);
    if (!storeKitchen(session, cache)) {
      this.kitchenMessage = "设备空间不足，无法开启同步";
      return;
    }
    this.openSyncedKitchen();
  }

  /* 写入失败时保留上一次成功保存的内容 */
  function kitchenSaveFailed() {
    window.clearTimeout(timer);
    this.kitchenMessage = "设备空间不足，修改未保存";
    this.renderKitchen();
    vant.showToast(this.kitchenMessage);
  }

  /* 连续收藏或调整口味只发起一次请求 */
  function queueKitchen() {
    if (!activeKitchen) {
      return;
    }
    if (this.kitchenPaused) {
      this.capacity = kitchenCapacity(session.cache);
      return;
    }
    window.clearTimeout(timer);
    this.kitchenMessage = "等待同步";
    timer = window.setTimeout(this.syncKitchenNow, KITCHEN_SYNC.delay);
  }

  /* 只在回到前台且距离上次检查足够久时读取新版本 */
  function resumeKitchen() {
    if (!document.hidden && Date.now() - lastCheck >= KITCHEN_SYNC.foregroundInterval) {
      this.syncKitchenNow();
    }
  }

  /* 暂停期间继续使用账号缓存，恢复后再合并 */
  function toggleKitchenPause() {
    if (!activeKitchen || this.kitchenBusy) {
      return;
    }
    var next = Object.assign({}, session.cache);
    next.paused = !next.paused;
    if (!storeKitchen(session, next)) {
      this.kitchenSaveFailed();
      return;
    }
    this.kitchenPaused = next.paused;
    window.clearTimeout(timer);
    this.syncKitchenNow();
  }

  /* 网络或容量问题不清空本地记录 */
  function kitchenError(error) {
    if (error.code === "23514" || error.message === "size") {
      return "云端空间已满，请先备份";
    }
    if (error.message === "space") {
      return "设备空间不足，请清理后重试";
    }
    if (error.message === "format") {
      return "无法同步，请检查应用更新";
    }
    return "同步未完成，请稍后重试";
  }

  /* 同时只允许一次读写，旧账号返回的结果不能更新新账号 */
  async function syncKitchenNow(choice) {
    if (!session || session !== activeKitchen) {
      return;
    }
    if (this.offlineKitchenOpen) {
      this.kitchenMessage = "本机厨房 · 联网确认账号后同步";
      return;
    }
    if (this.kitchenPaused) {
      this.kitchenMessage = "同步已暂停";
      return;
    }
    if (this.kitchenBusy) {
      session.again = true;
      return;
    }
    this.capacity = kitchenCapacity(session.cache);
    if (navigator.onLine === false) {
      this.kitchenMessage = "联网后自动同步";
      return;
    }
    window.clearTimeout(timer);
    var running = session;
    this.kitchenBusy = true;
    this.kitchenMessage = "正在同步";
    lastCheck = Date.now();
    try {
      var message = await syncKitchenSession(running, choice);
      if (running === session) {
        this.kitchenMessage = message;
        this.kitchenConflict = running.conflictRevision !== null;
      }
    } catch (error) {
      if (running === session) {
        this.kitchenMessage = kitchenError(error);
      }
    } finally {
      if (running === session) {
        this.kitchenBusy = false;
        this.capacity = kitchenCapacity(session.cache);
        if (running.again) {
          running.again = false;
          this.queueKitchen();
        }
      }
    }
  }

  /* 退出前把尚未开始上传的本机修改送出，失败时仍可下次登录重试 */
  async function flushKitchen() {
    if (!activeKitchen || this.kitchenPaused || this.kitchenBusy || this.kitchenConflict) {
      return;
    }
    var cache = activeKitchen.cache;
    if (!sameKitchenValue(kitchenForCloud(cache.local), cache.base)) {
      await this.syncKitchenNow();
    }
  }

  /* 没有登录时监听器不会发出请求 */
  function listenKitchen() {
    window.addEventListener("online", this.syncKitchenNow);
    document.addEventListener("visibilitychange", this.resumeKitchen);
  }

  /* 页面卸载时结束定时等待和事件监听 */
  function stopKitchen() {
    window.removeEventListener("online", this.syncKitchenNow);
    document.removeEventListener("visibilitychange", this.resumeKitchen);
    this.leaveKitchen();
  }

  return {
    data: createSyncState,
    mounted: listenKitchen,
    beforeUnmount: stopKitchen,
    methods: {
      joinKitchen: joinKitchen,
      leaveKitchen: leaveKitchen,
      openSyncedKitchen: openSyncedKitchen,
      renderKitchen: renderKitchen,
      enableKitchen: enableKitchen,
      kitchenSaveFailed: kitchenSaveFailed,
      queueKitchen: queueKitchen,
      resumeKitchen: resumeKitchen,
      toggleKitchenPause: toggleKitchenPause,
      flushKitchen: flushKitchen,
      syncKitchenNow: syncKitchenNow
    }
  };
}
