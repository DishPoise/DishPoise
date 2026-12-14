/* 每次下厨都有自己的心得，按菜谱保存的长期笔记仍在做法页 */
function createHistoryView() {
  // 每次多展示多少次下厨，以及新心得可以输入多少个字符
  var pageSize = 5;
  var reflectionLimit = 500;

  /* 一次只编辑一份心得，输入内容在保存前留在草稿里 */
  function historyState() {
    return {
      cookHistory: loadCookHistoryRecords(),
      historyLimit: pageSize,
      reflectionLimit: reflectionLimit,
      editingRecord: "",
      editingReview: mealReview(),
      originalReview: mealReview(),
      originalReflection: "",
      reflectionDraft: ""
    };
  }

  /* 出锅后和点击统计数字时都打开相同的下厨记录 */
  function showMealJournal() {
    this.openProfilePanel("journal");
  }

  /* 按菜谱编号计数，同名菜的做法不同，做过的次数也要分开 */
  function cookedCounts() {
    var counts = new Map();
    for (var record of this.cookHistory) {
      var count = counts.get(record.recipeId) || 0;
      counts.set(record.recipeId, count + 1);
    }
    return counts;
  }

  /* 展开到这道菜最近一次下厨的位置，已有心得可以在原处编辑或删除 */
  function openDishHistory(id) {
    var page = this;
    var position = 0;
    for (var record of this.cookHistory) {
      if (record.recipeId === id) {
        break;
      }
      position = position + 1;
    }
    this.historyLimit = Math.max(this.historyLimit, position + 1);
    this.showMealJournal();
    window.requestAnimationFrame(scrollToRecord);

    /* 等个人页面恢复滚动位置，再定位到所选菜谱 */
    function scrollToRecord() {
      var journal = page.$refs.mealJournal;
      if (!journal) {
        return;
      }
      for (var row of journal.querySelectorAll(".history-entry")) {
        if (row.dataset.dish === id) {
          row.scrollIntoView({ block: "center" });
          break;
        }
      }
    }
  }

  /* 复用云同步使用的编号，区分同一天做的同一道菜 */
  function historyRows() {
    var indexed = indexKitchenHistory(this.cookHistory);
    var rows = [];
    for (var key of indexed.keys()) {
      if (rows.length >= this.historyLimit) {
        break;
      }
      var record = indexed.get(key);
      var labels = [];
      if (typeof record.dateText === "string" && record.dateText) {
        labels.push(record.dateText.replace("-", "/"));
      }
      if (record.stars) {
        labels.push(record.stars + " 星");
      }
      if (record.feedbackLabel && record.feedbackLabel !== "只评星级") {
        labels.push(record.feedbackLabel);
      }
      if (!record.stars && (!record.feedbackLabel || record.feedbackLabel === "只评星级")) {
        labels.push("未评价");
      }
      // 内置菜改名后沿用新版标题，私房菜的历史仍保留当时填写的名称
      var title = record.nameMarkdown || record.recipeName;
      var dish = this.dishIndex[record.recipeId];
      if (dish && !dish.isCustom && dish.aliases && dish.aliases.includes(record.recipeName)) {
        title = dish.name;
      }
      rows.push({ key: key, record: record, title: title, summary: labels.join(" · ") });
    }
    return rows;
  }

  /* 用户需要时再展开下一组记录 */
  function moreHistory() {
    this.historyLimit = this.historyLimit + pageSize;
  }

  /* 切换厨房时关闭编辑，避免把上一人的草稿带到新账号 */
  function closeReflection() {
    this.editingRecord = "";
    this.originalReflection = "";
    this.reflectionDraft = "";
  }

  /* 先复制原文，取消时可直接丢弃草稿 */
  function editReflection(row) {
    this.editingRecord = row.key;
    this.editingReview = mealReview(row.record);
    this.originalReview = mealReview(row.record);
    this.originalReflection = row.record.reflection || "";
    this.reflectionDraft = this.originalReflection;
  }

  /* 先保存再刷新列表，空间不足时保留原记录和草稿 */
  function commitHistory(records, removed) {
    var taste = clonePlainData(this.userTasteProfile);
    if (removed) {
      taste = undoMealEffect(taste, removed.tasteEffect);
    }
    var learned = false;
    for (var record of records) {
      if (record.tasteEffect) {
        learned = true;
        break;
      }
    }
    // 保留手动选择的范围、忌口和开关，仅移除被删评价造成的偏移
    if (!records.length || (removed && removed.tasteEffect && !learned)) {
      for (var dimension of TASTE_DIMENSIONS) {
        taste[dimension.key] = DEFAULT_USER_TASTE_PROFILE[dimension.key];
      }
      taste.hasFeedback = false;
    }
    if (!saveKitchenFeedback(taste, records)) {
      vant.showToast("记录未更改，请检查本机空间");
      return false;
    }
    this.userTasteProfile = taste;
    this.cookHistory = records;
    return true;
  }

  /* 修改一条旧记录时保留其他记录的编号，区分同一天、同一道菜的多条评价 */
  function changeRecord(records, key, remove, text) {
    var indexed = indexKitchenHistory(records);
    var next = [];
    for (var id of indexed.keys()) {
      var record = indexed.get(id);
      if (id === key) {
        if (remove) {
          continue;
        }
        record = Object.assign({}, record, { reflection: text });
      }
      if (!record.recordId) {
        record = Object.assign({}, record, { recordId: id });
      }
      next.push(record);
    }
    return next;
  }

  /* 同步期间他人改过评价或心得时，先让用户核对新内容 */
  function saveReflection(row) {
    var latest = mealReview(row.record);
    if (!sameKitchenValue(latest, this.originalReview)) {
      this.originalReview = latest;
      vant.showToast("这次评价已更新，请核对后再保存");
      return;
    }
    var current = row.record.reflection || "";
    if (current !== this.originalReflection) {
      this.originalReflection = current;
      if (current && current !== this.reflectionDraft) {
        this.reflectionDraft = current + "\n" + this.reflectionDraft;
      }
      vant.showToast("另一台设备更新了心得，请核对后再保存");
      return;
    }
    var text = this.reflectionDraft.trim();
    var next = changeRecord(this.cookHistory, row.key, false, text);
    var record = indexKitchenHistory(next).get(row.key);
    var recipe = this.dishIndex[record.recipeId];
    if (!storeMealReview(this, next, record, this.editingReview, recipe)) {
      vant.showToast("修改未保存，请检查本机空间");
      return;
    }
    this.cookHistory = next;
    this.closeReflection();
    vant.showToast("下厨记录已更新");
  }

  /* 确认期间若切换账号或收到同步更新，放弃本次删除 */
  function askDeleteHistory(row) {
    var page = this;
    var kitchen = activeKitchen;
    var username = this.accountState.username;
    var before = this.cookHistory;
    var title = "清空下厨记录？";
    var message = "将删除全部 " + before.length + " 条记录及心得，清除评价学习结果，手动口味不变";
    var button = "确认清空";
    if (row) {
      title = "删除这次下厨记录？";
      message = "将删除这次「" + row.record.recipeName + "」的记录及心得";
      button = "确认删除";
    }
    if (kitchen) {
      message = message + "，同步后其他设备也会删除";
    }
    message = message + "。菜谱和收藏会保留";
    confirmChange(title, message, button, removeConfirmed);

    /* 仅在用户确认后写入当前厨房 */
    function removeConfirmed() {
      if (activeKitchen !== kitchen || username !== page.accountState.username || before !== page.cookHistory) {
        vant.showToast("记录有更新，请重新确认");
        return;
      }
      var next = [];
      if (row) {
        next = changeRecord(before, row.key, true, "");
      }
      if (commitHistory.call(page, next, row && row.record)) {
        if (!row || row.key === page.editingRecord) {
          page.closeReflection();
        }
        if (!row) {
          page.historyLimit = pageSize;
        }
        vant.showToast("已删除下厨记录");
      }
    }
  }

  return {
    data: historyState,
    computed: { historyRows: historyRows, cookedCounts: cookedCounts },
    watch: {
      "accountState.username": closeReflection,
      kitchenEnabled: closeReflection
    },
    methods: {
      showMealJournal: showMealJournal,
      openDishHistory: openDishHistory,
      moreHistory: moreHistory,
      closeReflection: closeReflection,
      editReflection: editReflection,
      saveReflection: saveReflection,
      askDeleteHistory: askDeleteHistory
    }
  };
}
