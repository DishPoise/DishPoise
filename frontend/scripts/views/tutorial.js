/* 自动保存、手动重试和跳转教程共用同一条导入流程 */
function createTutorialView() {
  /* 首次默认开启，之后沿用用户在本机的选择 */
  function tutorialState() {
    return { autoTutorial: readStoredJson(AUTO_TUTORIAL_KEY) !== false };
  }

  /* 仅在开启扩展同步后随账号保存 */
  function changeAutoTutorial(enabled) {
    this.autoTutorial = enabled;
    if (extraSyncActive()) {
      if (!saveExtraPart("settings", syncedSettings(this.accountState, enabled))) {
        this.autoTutorial = !enabled;
        vant.showToast("自动导入设置未保存");
      }
      return;
    }
    if (!writeStoredJson(AUTO_TUTORIAL_KEY, enabled)) {
      vant.showToast("本次选择仅在当前页面生效");
    }
  }

  /* 编辑或重新同步后使用最新的私房菜，避免打开旧预览 */
  function linkedTutorial(result) {
    if (!result.tutorialId) {
      return null;
    }
    return this.dishIndex[result.tutorialId] || null;
  }

  /* 预览、导入失败和已保存三种情况都可以继续编辑 */
  function editTutorial(result) {
    var recipe = this.linkedTutorial(result);
    if (recipe) {
      this.handleOpenEditRecipe(recipe);
      return;
    }
    this.editCreation(result.recipe);
    this.editorForm.tutorialResult = result;
  }

  /* 用户点选某份结果时打开教程，已导入过的结果直接复用 */
  function openTutorial(result) {
    if (this.creationBusy) {
      return;
    }
    try {
      var linked = importTutorials(this, [result]);
      this.creationMessage = "";
      this.handleOpenRecipe(linked[0].id);
    } catch (error) {
      this.creationMessage = error.message;
      vant.showToast(error.message);
    }
  }

  /* 用户已经切走、正在编辑或还有其他计时任务时不抢占页面 */
  function canShowTutorial() {
    if (document.hidden || this.activeTab !== "studio" || this.studioMode !== "ai" || this.showEditorPopup) {
      return false;
    }
    for (var timer of this.timers) {
      if (timer.status === "running" || timer.status === "paused") {
        return false;
      }
    }
    return true;
  }

  /* 一道菜成功时直接跟做，多菜系保留结果列表供选择 */
  function finishTutorials(single) {
    if (!this.autoTutorial || !this.creationResults.length) {
      return;
    }
    try {
      var recipes = importTutorials(this, this.creationResults);
      if (single && canShowTutorial.call(this)) {
        this.handleOpenRecipe(recipes[0].id);
        vant.showToast("已加入私房菜，可直接跟做");
      }
    } catch (error) {
      this.creationMessage = error.message;
    }
  }

  return {
    data: tutorialState,
    methods: {
      changeAutoTutorial: changeAutoTutorial,
      linkedTutorial: linkedTutorial,
      editTutorial: editTutorial,
      openTutorial: openTutorial,
      finishTutorials: finishTutorials
    }
  };
}
