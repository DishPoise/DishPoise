/* 组装口味、忌口和下厨反馈的 Vue 配置，供主页面组合使用 */
function createTasteView() {
  var radar = {
    radarCenterX: 106,
    radarCenterY: 98,
    radarMaxRadius: 64
  };

  /* 初次打开时创建口味、忌口和下厨反馈的页面状态 */
  function createTasteState() {
    return {
      userTasteProfile: loadUserTasteProfile(),
      draftReflection: "",
      finishedCustomRecord: "",
      draftReview: mealReview(),
      tasteDraft: null,
      tasteLevelGroups: TASTE_LEVEL_GROUPS,
      tastePresets: TASTE_STYLE_PRESETS,
      avoidOptions: AVOID_INGREDIENT_OPTIONS,
      radarAxisLines: buildRadarAxisLines(
        radar.radarCenterX,
        radar.radarCenterY,
        radar.radarMaxRadius
      ),
      radarOuterGrid: buildRadarGridPoints(1, radar.radarCenterX, radar.radarCenterY, radar.radarMaxRadius),
      radarMidGrid: buildRadarGridPoints(0.63, radar.radarCenterX, radar.radarCenterY, radar.radarMaxRadius),
      radarInnerGrid: buildRadarGridPoints(0.25, radar.radarCenterX, radar.radarCenterY, radar.radarMaxRadius)
    };
  }

  /*
   * 获取当前已勾选忌口食材的中文名称数组
   * 返回忌口中文名列表
   */
  function computeAvoidedIngredientLabels() {
    var avoidIds = this.userTasteProfile.avoidIngredientIds;
    var labels = [];
    var index = 0;
    for (index = 0; index < AVOID_INGREDIENT_OPTIONS.length; index = index + 1) {
      var option = AVOID_INGREDIENT_OPTIONS[index];
      if (avoidIds.indexOf(option.id) >= 0) {
        labels.push(option.label);
      }
    }
    return labels;
  }

  /*
   * 拼接当前忌口提示文案，便于在首页和口味页直观展示被屏蔽的原因
   * 返回顿号分隔的忌口文本
   */
  function computeAvoidedSummaryText() {
    return this.avoidedIngredientLabels.join("、");
  }

  /* 旧版没有这个字段，沿用开启推荐的默认设置 */
  function personalized() {
    return this.userTasteProfile.personalized !== false;
  }

  /* 开关单独保存，不提交未确认的口味草稿 */
  function changePersonalization(enabled) {
    var profile = clonePlainData(this.userTasteProfile);
    profile.personalized = enabled;
    saveRecommendation.call(this, profile);
  }

  /* 保存开关或喜好时只提交当前资料，保留尚未确认的口味草稿 */
  function saveRecommendation(profile) {
    if (!saveUserTasteProfile(profile)) {
      vant.showToast("设置未保存，请检查本机空间");
      return;
    }
    this.userTasteProfile = profile;
  }

  /* 标记独立于收藏，可以同时爱吃、爱做，也能逐个取消 */
  function markedDish(field, id) {
    var ids = this.userTasteProfile[field];
    return Array.isArray(ids) && ids.includes(id);
  }

  /* 保存成功后再刷新推荐，避免空间不足时按钮亮了却没记住 */
  function toggleDishMark(field, id) {
    var profile = clonePlainData(this.userTasteProfile);
    var ids = profile[field] || [];
    if (this.markedDish(field, id)) {
      ids.splice(ids.indexOf(id), 1);
    } else {
      ids.push(id);
    }
    profile[field] = ids;
    saveRecommendation.call(this, profile);
  }

  /* 切回初始推荐只停用学习，随时能切回，不需要改写历史 */
  function changeLearning(enabled) {
    var profile = clonePlainData(this.userTasteProfile);
    profile.learnFromMeals = enabled;
    saveRecommendation.call(this, profile);
  }

  /* 滑条只修改草稿，首页和菜价仍然使用已经保存的偏好 */
  function shownTasteProfile() {
    return this.tasteDraft || this.userTasteProfile;
  }

  /* 从选择的快捷搭配或自定范围生成各行的显示值 */
  function tasteRanges() {
    return activeTasteRanges(this.shownTasteProfile);
  }

  /* 区分全部喜欢、部分选择和还没有选择 */
  function tasteState() {
    return tasteSelectionState(this.tasteRanges);
  }

  /* 第一次修改才复制原有数据，取消后直接丢弃 */
  function prepareTasteDraft() {
    if (!this.tasteDraft) {
      this.tasteDraft = clonePlainData(this.userTasteProfile);
    }
    return this.tasteDraft;
  }

  /* 保存时只合并口味选择，避免覆盖编辑期间新加的忌口和自评 */
  function saveTasteDraft() {
    if (!this.tasteDraft) {
      return;
    }
    var next = clonePlainData(this.userTasteProfile);
    next.ranges = this.tasteDraft.ranges;
    next.presetIds = this.tasteDraft.presetIds;
    if (!saveUserTasteProfile(next)) {
      vant.showToast("保存失败，请检查本机存储空间");
      return;
    }
    this.userTasteProfile = next;
    this.tasteDraft = null;
    vant.showToast("口味已保存");
  }

  /* 取消会同时还原档位、搭配和预览图 */
  function cancelTasteDraft() {
    this.tasteDraft = null;
  }

  /* 一键全选和清空都不会修改单独保存的忌口 */
  function setEveryTaste(selected) {
    var draft = this.prepareTasteDraft();
    draft.presetIds = [];
    draft.ranges = {};
    if (selected) {
      draft.ranges = allTasteRanges();
    }
  }

  /*
   * 计算自然语言口味总结文本
   */
  function computeTasteSummaryText() {
    return buildTasteSummaryText(this.shownTasteProfile);
  }

  /*
   * 计算五维风味雷达多边形坐标字符串
   */
  function computeRadarPolygonPoints() {
    return buildRadarPolygonPoints(
      this.shownTasteProfile,
      radar.radarCenterX,
      radar.radarCenterY,
      radar.radarMaxRadius
    );
  }

  /*
   * 计算雷达图中每个已选档位的坐标
   * 返回带坐标信息的顶点数组
   */
  function computeRadarDataPoints() {
    return buildRadarDataPoints(
      this.shownTasteProfile,
      radar.radarCenterX,
      radar.radarCenterY,
      radar.radarMaxRadius
    );
  }

  /* 拖动端点或清除一行时更新该组范围 */
  function changeTasteRange(groupKey, range) {
    var draft = this.prepareTasteDraft();
    setTasteRange(draft, groupKey, range);
  }

  /* 点文字也能选档和取消，不需要精确拖动 */
  function methodSelectTasteLevel(groupKey, levelIndex) {
    var draft = this.prepareTasteDraft();
    applyTasteLevelSelection(draft, groupKey, levelIndex);
  }

  /* 搭配可以叠选，移除最后一个搭配会回到之前的手动选择 */
  function methodApplyTastePreset(presetId) {
    var draft = this.prepareTasteDraft();
    var position = draft.presetIds.indexOf(presetId);
    if (position >= 0) {
      draft.presetIds.splice(position, 1);
    } else {
      draft.presetIds.push(presetId);
    }
  }

  /*
   * 判断忌口食材是否已选中
   * 参数 ingredientId 为食材编号
   * 返回布尔值
   */
  function methodIsAvoidIngredientSelected(ingredientId) {
    return this.userTasteProfile.avoidIngredientIds.indexOf(ingredientId) >= 0;
  }

  /*
   * 获取忌口按钮类型
   * 参数 ingredientId 为食材编号
   * 返回按钮类型字符串
   */
  function methodGetAvoidButtonType(ingredientId) {
    if (this.isAvoidIngredientSelected(ingredientId)) {
      return "danger";
    }
    return "default";
  }

  /*
   * 切换某项忌口食材并保存
   * 参数 ingredientId 为食材编号
   */
  function methodToggleAvoidIngredient(ingredientId) {
    var list = this.userTasteProfile.avoidIngredientIds;
    var pos = list.indexOf(ingredientId);
    if (pos >= 0) {
      list.splice(pos, 1);
    } else {
      list.push(ingredientId);
    }
    saveUserTasteProfile(this.userTasteProfile);
  }

  /*
   * 一键清空全部已选忌口，立即恢复首页与菜价页的全部推荐菜谱
   */
  function methodClearAllAvoidances() {
    this.userTasteProfile.avoidIngredientIds = [];
    if (saveUserTasteProfile(this.userTasteProfile)) {
      vant.showToast("已清空全部忌口，菜谱已恢复展示");
    }
  }

  /* 换一道菜或保存后不沿用上一道菜的评价 */
  function resetFeedback() {
    this.finishedCustomRecord = "";
    this.draftReview = mealReview();
    this.draftReflection = "";
  }

  /* 自创菜出锅时先记下完成，再打开同一条记录，补写评价不会新增一顿 */
  function finishCustomMeal() {
    var record = methodSubmitCookingFeedback.call(this);
    if (!record) {
      return;
    }
    this.finishedCustomRecord = record.recordId;
    this.editReflection({ key: record.recordId, record: record });
  }

  /* 如果用户删了刚记的这顿饭，恢复手动记录入口 */
  function customMealSaved() {
    if (!this.finishedCustomRecord) {
      return false;
    }
    for (var record of this.cookHistory) {
      if (record.recordId === this.finishedCustomRecord) {
        return true;
      }
    }
    return false;
  }

  /* 每次下厨单独保存心得，只有开启个性化时才从评价中学习 */
  function methodSubmitCookingFeedback() {
    if (!this.activeRecipe) {
      return;
    }
    var record = {
      recordId: newKitchenId(),
      cookedAt: Date.now(),
      recipeId: this.activeRecipe.id,
      recipeName: this.activeRecipe.name,
      nameMarkdown: this.activeRecipe.nameMarkdown || "",
      dateText: formatTodayShortDate(),
      stars: null,
      feedbackLabel: "",
      reflection: this.draftReflection.trim()
    };
    // 保存成品才算一次下厨，生成草稿和打开教程都不参与学习
    if (!followsInterests(this.userTasteProfile)) {
      record.skipLearning = true;
    } else if (this.activeRecipe.isCustom) {
      record.learnCustom = true;
    }
    var history = this.cookHistory.slice();
    history.unshift(record);
    if (!storeMealReview(this, history, record, this.draftReview, this.activeRecipe)) {
      vant.showToast("记录未保存，请检查本机空间");
      return;
    }
    this.cookHistory = history;
    resetFeedback.call(this);
    vant.showToast("已保存下厨记录");
    return record;
  }

  return {
    data: createTasteState,
    watch: {
      activeRecipeId: resetFeedback,
      "accountState.username": resetFeedback,
      kitchenEnabled: resetFeedback
    },
    computed: {
      personalized: personalized,
      customMealSaved: customMealSaved,
      avoidedIngredientLabels: computeAvoidedIngredientLabels,
      avoidedSummaryText: computeAvoidedSummaryText,
      shownTasteProfile: shownTasteProfile,
      tasteRanges: tasteRanges,
      tasteState: tasteState,
      tasteSummaryText: computeTasteSummaryText,
      radarPolygonPoints: computeRadarPolygonPoints,
      radarDataPoints: computeRadarDataPoints
    },
    methods: {
      changePersonalization: changePersonalization,
      finishCustomMeal: finishCustomMeal,
      markedDish: markedDish,
      toggleDishMark: toggleDishMark,
      changeLearning: changeLearning,
      prepareTasteDraft: prepareTasteDraft,
      setEveryTaste: setEveryTaste,
      changeTasteRange: changeTasteRange,
      saveTasteDraft: saveTasteDraft,
      cancelTasteDraft: cancelTasteDraft,
      handleSelectTasteLevel: methodSelectTasteLevel,
      handleApplyTastePreset: methodApplyTastePreset,
      isAvoidIngredientSelected: methodIsAvoidIngredientSelected,
      getAvoidButtonType: methodGetAvoidButtonType,
      handleToggleAvoidIngredient: methodToggleAvoidIngredient,
      handleClearAllAvoidances: methodClearAllAvoidances,
      handleSubmitCookingFeedback: methodSubmitCookingFeedback
    }
  };
}
