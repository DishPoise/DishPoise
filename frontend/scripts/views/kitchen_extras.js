/* 扩展同步由每台设备单独授权，账号切换后不会沿用上一人的开关 */
function createExtraSyncView() {
  /* 所有新装和旧版缓存默认保持关闭 */
  function extraState() {
    return { extrasEnabled: false };
  }

  /* 从服务器开始时只使用账号数据，合并时保留不同条目，同项以云端为准 */
  function prepareExtras(cache, includeDevice) {
    var incoming = {};
    if (includeDevice) {
      incoming = deviceKitchenExtras();
      if (!validExtraSections(incoming)) {
        return null;
      }
    }
    var next = Object.assign({}, cache);
    var local = basicKitchenOnly(cache.local);
    var decision = { choice: "remote" };
    mergeExtraSections(local, {}, incoming, cache.local, decision);
    if (cache.pendingExtras) {
      // 上次关闭时未上传的改动继续按三份数据合并，不让新设备覆盖它们
      var pending = cache.pendingExtras;
      if (!validExtraSections(pending.base) || !validExtraSections(pending.local)) {
        return null;
      }
      var combined = {};
      mergeExtraSections(combined, pending.base, pending.local, local, { choice: "local" });
      Object.assign(local, combined);
      delete next.pendingExtras;
    }
    next.local = local;
    next.expanded = true;
    return next;
  }

  /*
   * 关闭扩展同步时，返回一份仍可继续同步收藏等基础内容的缓存
   * 将未上传的改动单独保存，避免下次只收藏一道菜时把已关闭的资料一起发出去
   */
  function detachExtras(cache) {
    var next = Object.assign({}, cache);
    var base = copyExtraSections(cache.base);
    var current = copyExtraSections(cache.local);
    if (!sameKitchenValue(base, current)) {
      next.pendingExtras = { base: base, local: current };
    }
    next.local = Object.assign(basicKitchenOnly(cache.local), base);
    next.expanded = false;
    return next;
  }

  /* 确认期间账号或缓存有变化时不执行，避免将访客数据发给另一个人 */
  function changeExtraSync(enabled, includeDevice) {
    var session = activeKitchen;
    if (!session || this.kitchenBusy || this.backupBusy || enabled === this.extrasEnabled) {
      return;
    }
    var cache = session.cache;
    var page = this;
    var title = "关闭扩展同步？";
    var message = "切回本机资料，云端内容会保留";
    var action = "关闭扩展同步";
    if (enabled) {
      title = "开启扩展同步？";
      action = "确认开启";
      message = "改用云端资料，保留本机原件";
      if (includeDevice) {
        message = "合并地区、家庭资料和厨房记录。内容冲突时以云端为准";
      }
      if (cache.pendingExtras) {
        message = message + "。上次未同步的改动优先保留";
      }
    }
    confirmChange(title, message, action, confirmExtraSync);

    /* 先写入账号缓存，成功后再切换界面和启动同步 */
    function confirmExtraSync() {
      if (session !== activeKitchen || session.cache !== cache || page.kitchenBusy) {
        vant.showToast("内容有变，请重新确认");
        return;
      }
      var next;
      if (enabled) {
        next = prepareExtras(cache, includeDevice);
      } else {
        next = detachExtras(cache);
      }
      if (!next || !validKitchen(next.local) || !storeKitchen(session, next)) {
        vant.showToast("同步设置未保存，请重试");
        return;
      }
      page.extrasEnabled = enabled;
      if (enabled) {
        applyKitchenExtras(page, next.local, true);
      } else {
        applyKitchenExtras(page, deviceKitchenExtras(), true);
      }
      page.capacity = kitchenCapacity(next);
      page.syncKitchenNow();
    }
  }

  return { data: extraState, methods: { changeExtraSync: changeExtraSync } };
}
