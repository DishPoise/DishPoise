/* 备份只包含本机厨房，账号登录凭据和个人资料不写进文件 */
function createKitchenBackupView() {
  /* 文件选择和写入期间防止重复点击 */
  function createBackupState() {
    return { backupBusy: false };
  }

  /* 浏览器通过临时下载地址保存，随后释放文件占用的内存 */
  function downloadKitchenFile(content) {
    var file = new Blob([content], { type: "application/json" });
    var link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "DishPoise-" + Date.now() + ".json";
    link.click();
    /* 给浏览器留出接收下载的时间 */
    function releaseFile() {
      URL.revokeObjectURL(link.href);
    }
    window.setTimeout(releaseFile, KITCHEN_SYNC.downloadDelay);
  }

  /* 安卓使用系统文件选择器，取消时保留原来的厨房 */
  async function exportKitchen() {
    if (!activeKitchen || this.backupBusy) {
      return;
    }
    this.backupBusy = true;
    try {
      var content = activeKitchen.cache.local;
      if (!this.extrasEnabled) {
        content = basicKitchenOnly(content);
      }
      var backup = { dishpoise: KITCHEN_FORMAT, kitchen: content };
      var text = JSON.stringify(backup);
      var bridge = getAndroidBridge();
      if (bridge) {
        var result = await bridge.Plugins.KitchenBackup.save({ content: text });
        if (result.saved) {
          vant.showToast("备份已保存");
        }
      } else {
        downloadKitchenFile(text);
      }
    } catch (error) {
      vant.showToast("备份未完成，请检查存储空间");
    } finally {
      this.backupBusy = false;
    }
  }

  /* 合并前校验来源和数据结构，确认期间切换账号或内容变化时停止 */
  async function importKitchen(event) {
    var file = event.target.files[0];
    event.target.value = "";
    if (!file || this.backupBusy || !activeKitchen) {
      return;
    }
    var session = activeKitchen;
    var current = session.cache;
    this.backupBusy = true;
    try {
      if (file.size > KITCHEN_DECODE_LIMIT) {
        throw new Error("size");
      }
      var data = JSON.parse(await file.text());
      if (data.dishpoise !== KITCHEN_FORMAT || !validKitchen(data.kitchen)) {
        throw new Error("format");
      }
      var message = "合并到 @" + this.accountState.username + " 的厨房，开启同步时会上传文字内容。确定继续吗？";
      if (!this.extrasEnabled && Object.keys(copyExtraSections(data.kitchen)).length) {
        message = message + " 扩展同步尚未开启，本次只合并基础数据";
      }
      try {
        await vant.showConfirmDialog({ title: "合并备份", message: message, confirmButtonText: "确认合并" });
      } catch (cancelled) {
        return;
      }
      if (activeKitchen !== session || session.cache !== current || this.kitchenBusy) {
        vant.showToast("厨房内容有变化，请重新选择备份");
        return;
      }
      var next = Object.assign({}, current);
      var incoming = data.kitchen;
      if (!this.extrasEnabled) {
        incoming = basicKitchenOnly(incoming);
      }
      var decision = { choice: "remote" };
      next.local = mergeKitchen(emptyKitchen(), incoming, current.local, decision);
      if (sameKitchenValue(current.local.taste, emptyKitchen().taste)) {
        next.local.taste = clonePlainData(incoming.taste);
      } else {
        next.local.taste = clonePlainData(current.local.taste);
      }
      var here = current.local.taste.avoidIngredientIds;
      next.local.taste.avoidIngredientIds = mergeKitchenIds([], incoming.taste.avoidIngredientIds, here);
      if (commitLocalKitchen(session, next)) {
        session.render();
        vant.showToast("备份已合并");
      }
    } catch (error) {
      vant.showToast("无法读取备份，请选择饭事有谱导出的文件");
    } finally {
      this.backupBusy = false;
    }
  }

  return {
    data: createBackupState,
    methods: { exportKitchen: exportKitchen, importKitchen: importKitchen }
  };
}
