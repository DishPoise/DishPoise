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
    var message = "恢复显示本机原来的设置、库存和笔记。账号里的数据会保留";
    var action = "关闭扩展同步";
    if (enabled) {
      title = "开启扩展同步？";
      action = "确认开启";
      message = "从当前账号读取扩展资料。此后对这些资料的修改会同步到东京，本机原件保留";
      if (includeDevice) {
        message = "将本机设置、地区、家庭资料、库存、菜单、采购勾选、个人菜价和笔记合并到当前账号并同步到东京。同项优先保留云端值，本机原件保留";
      }
      if (cache.pendingExtras) {
        message = message + "。上次关闭前还有未上传的修改，重新开启会恢复这些修改，同一项以未上传的修改为准";
      }
    }
    confirmChange(title, message, action, confirmExtraSync);

    /* 先写入账号缓存，成功后再切换界面和启动同步 */
    function confirmExtraSync() {
      if (session !== activeKitchen || session.cache !== cache || page.kitchenBusy) {
        vant.showToast("厨房数据已变化，请重新确认");
        return;
      }
      var next;
      if (enabled) {
        next = prepareExtras(cache, includeDevice);
      } else {
        next = detachExtras(cache);
      }
      if (!next || !validKitchen(next.local) || !storeKitchen(session, next)) {
        vant.showToast("无法保存同步设置，本机数据已保留");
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
