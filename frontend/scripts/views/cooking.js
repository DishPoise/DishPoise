/* 组装烹饪详情、教程和备料的 Vue 配置，供主页面组合使用 */
function createCookingView() {
  var noteKey = "recipe_personal_notes_v1";
  var noteLimit = 100;
  var foodPictures = {
    tomato: "assets/icons/tomato.svg",
    egg: "assets/icons/egg.svg",
    salt: "assets/icons/salt.svg",
    scallion: "assets/icons/scallion.svg",
    cooking_oil: "assets/icons/oil.svg",
    sugar: "assets/icons/sugar.svg",
    ginger: "assets/icons/ginger.svg",
    garlic: "assets/icons/garlic.svg",
    broccoli: "assets/icons/broccoli.svg",
    sea_bass: "assets/icons/fish.svg",
    shrimp: "assets/icons/shrimp.svg",
    prawn: "assets/icons/shrimp.svg"
  };

  /* 初次打开时创建烹饪详情、教程和备料的页面状态 */
  function createCookingState() {
    return {
      currentStepIndex: 0,
      foodPictures: foodPictures,
      dishNotes: readStoredJson(noteKey) || {},
      editingNote: false,
      draftNote: "",
      noteLimit: noteLimit,
      prepCheckedMap: {},
      guideVideoOpen: false,
      showUtensilPopup: false,
      selectedUtensilItem: null
    };
  }

  /*
   * 计算当前正在烹饪或自评的菜谱对象
   */
  function computeActiveRecipe() {
    return this.dishIndex[this.activeRecipeId] || findRecipeInList(this.historicalRecipes, this.activeRecipeId);
  }

  /* 显示第三方成品参考图的原作者和授权信息 */
  function activeCredit() {
    if (!this.activeRecipe) {
      return null;
    }
    var credit = PHOTO_CREDITS[this.activeRecipe.name];
    if (credit && credit.url === resolveRecipeDisplayImage(this.activeRecipe)) {
      return credit;
    }
    return null;
  }

  /* 优先展示自己写的心得，其他菜谱保留空白的记录入口 */
  function cookingNote() {
    var note = this.dishNotes[this.activeRecipeId];
    if (note) {
      return note;
    }
    return "";
  }

  /* 打开编辑框后自动定位到文字末尾，便于续写 */
  function beginNote() {
    this.draftNote = this.cookingNote;
    this.editingNote = true;
    var page = this;
    this.$nextTick(focusNote);

    /* 等输入框出现在页面上以后再唤起手机键盘 */
    function focusNote() {
      if (page.$refs.noteField) {
        page.$refs.noteField.focus();
      }
    }
  }

  /* 空白内容表示删除本菜的笔记，保存失败时保留草稿 */
  function saveNote() {
    var notes = clonePlainData(this.dishNotes);
    var message = this.draftNote.trim();
    if (message) {
      notes[this.activeRecipeId] = message;
    } else {
      delete notes[this.activeRecipeId];
    }
    writeStoredJson(noteKey, notes);
    var saved = readStoredJson(noteKey);
    if (!saved || saved[this.activeRecipeId] !== notes[this.activeRecipeId]) {
      vant.showToast("笔记没有保存，请检查手机存储空间");
      return;
    }
    this.dishNotes = saved;
    this.editingNote = false;
  }

  /* 取消编辑时不更改原有笔记 */
  function closeNote() {
    this.editingNote = false;
  }

  /* 统计已经勾选的食材，方便备菜时看还有多少没准备 */
  function preparedCount() {
    var count = 0;
    for (var index = 0; index < this.measuredIngredients.length; index = index + 1) {
      if (this.isPrepChecked(this.measuredIngredients[index].id)) {
        count = count + 1;
      }
    }
    return count;
  }

  /* 跳过长用料表，直接查看正在进行的步骤 */
  function jumpToDirections() {
    var directions = this.$refs.directions;
    if (directions) {
      directions.scrollIntoView({ block: "start" });
    }
  }

  /* 返回当前菜谱的参考素材，供烹饪页显示图片或视频入口 */
  function computeActiveRecipeGuide() {
    return findRecipeGuide(this.activeRecipe);
  }

  /* 返回参考视频的原站地址，方便播放器不可用时打开原视频 */
  function computeGuideVideoLink() {
    if (!this.activeRecipeGuide || !this.activeRecipeGuide.videoId) {
      return "";
    }
    return "https://www.bilibili.com/video/" + this.activeRecipeGuide.videoId + "/";
  }

  /* 用户展开视频后才返回播放器地址，避免页面打开时加载外部播放器 */
  function computeGuideVideoPlayer() {
    if (!this.guideVideoOpen || !this.guideVideoLink) {
      return "";
    }
    return "https://player.bilibili.com/player.html?bvid=" + this.activeRecipeGuide.videoId + "&page=1&autoplay=0";
  }

  /* 展开或收起当前菜谱的参考视频 */
  function methodToggleGuideVideo() {
    this.guideVideoOpen = !this.guideVideoOpen;
  }

  /*
   * 计算当前菜谱的口味契合度百分比
   */
  function computeActiveRecipeMatchScore() {
    if (!this.activeRecipe) {
      return null;
    }
    return computeTasteMatchScore(this.userTasteProfile, this.activeRecipe.tasteVector);
  }

  /*
   * 计算当前菜谱在当前人数下的成本估算
   */
  function computeActiveRecipeCost() {
    if (!this.activeRecipe) {
      return { estimatedYuan: null, hasPriceEstimate: false, averageDeltaPercent: 0 };
    }
    return estimateRecipeCost(this.activeRecipe, this.marketPrices, this.currentServings);
  }

  /*
   * 计算当前菜谱在当前人数下的营养素数据
   */
  function computeActiveNutrition() {
    return calculateRecipeNutrition(this.activeRecipe, this.currentServings);
  }

  /*
   * 计算当前菜谱在当前人数下的实物量具清单
   */
  function computeMeasuredIngredients() {
    if (!this.activeRecipe) {
      return [];
    }
    return getMeasuredRecipeIngredients(this.activeRecipe, this.currentServings);
  }

  /* 按用餐人数换算本步实际加入量，与下方整道菜合计区分 */
  function stepAdditions() {
    var step = this.activeStep;
    var portions = [];
    if (!step || !step.addGrams) {
      return portions;
    }
    var base = this.activeRecipe.baseServings || BASE_SERVINGS_DEFAULT;
    // 按下锅顺序排列，同一行文字和量具共用一次换算结果
    for (var id of Object.keys(step.addGrams)) {
      var item = findRecipeInList(this.activeRecipe.ingredients, id);
      if (item) {
        var portion = { id: id, name: item.name, grams: step.addGrams[id] };
        portions.push(buildMeasuredIngredient(portion, this.currentServings, base));
      }
    }
    return portions;
  }

  /*
   * 计算当前烹饪步骤对象
   */
  function computeActiveStep() {
    if (!this.activeRecipe || this.activeRecipe.steps.length === 0) {
      return null;
    }
    var safeIndex = this.currentStepIndex;
    if (safeIndex < 0 || safeIndex >= this.activeRecipe.steps.length) {
      safeIndex = 0;
    }
    return this.activeRecipe.steps[safeIndex];
  }

  /*
   * 打开指定菜谱并切换至分步烹饪/菜谱详情页
   * 参数 recipeId 为菜谱编号
   */
  function methodOpenRecipe(recipeId) {
    var found = this.dishIndex[recipeId] || findRecipeInList(this.historicalRecipes, recipeId);
    if (!found) {
      return;
    }
    if (this.activeRecipeId !== found.id) {
      this.activeRecipeId = found.id;
      this.currentStepIndex = 0;
    }
    this.activeTab = "cook";
  }

  /*
   * 将当前选择人数保存为家庭默认做菜人数
   */
  function methodSaveDefaultServings() {
    this.accountState.defaultServings = this.currentServings;
    saveUserAccountState(this.accountState);
    vant.showToast("已设为默认 " + this.currentServings + " 人份");
  }

  /*
   * 渲染单项食材的手绘实物量具 SVG
   * 参数 measuredItem 为换算后的食材对象
   * 返回 SVG 字符串
   */
  function methodGetUtensilSvg(measuredItem) {
    return renderUtensilIllustration(measuredItem.utensilType, measuredItem.fillRatio);
  }

  /*
   * 打开实物量具放大参照弹层
   * 参数 measuredItem 为换算后的食材对象
   */
  function methodOpenUtensilPopup(measuredItem) {
    this.selectedUtensilItem = measuredItem;
    this.showUtensilPopup = true;
  }

  /*
   * 关闭实物量具放大参照弹层
   */
  function methodCloseUtensilPopup() {
    this.showUtensilPopup = false;
  }

  /*
   * 查询当前菜谱某食材的备料勾选态
   * 参数 ingredientId 为食材编号
   * 返回布尔值
   */
  function methodIsPrepChecked(ingredientId) {
    if (!this.activeRecipe) {
      return false;
    }
    var key = this.activeRecipe.id + "::" + ingredientId;
    return Boolean(this.prepCheckedMap[key]);
  }

  /*
   * 切换某项食材的备料勾选状态
   * 参数 ingredientId 为食材编号
   */
  function methodTogglePrepChecked(ingredientId) {
    if (!this.activeRecipe) {
      return;
    }
    var key = this.activeRecipe.id + "::" + ingredientId;
    this.prepCheckedMap[key] = !this.prepCheckedMap[key];
  }

  /* 切换步骤时把专注模式滚回顶部，避免新步骤的第一句话被略过 */
  function showStepStart() {
    if (!this.focusCooking) {
      return;
    }
    this.$nextTick(moveToTop);

    /* 专注模式使用自己的滚动区域，不改变底层菜谱的位置 */
    function moveToTop() {
      var screen = document.querySelector(".focus-screen");
      if (screen) {
        screen.scrollTop = 0;
      }
    }
  }

  /* 切换菜谱或离开烹饪页时停止播放旧教程 */
  function closeGuideVideo() {
    this.guideVideoOpen = false;
    this.editingNote = false;
  }

  /* 视频菜谱没有列出厨具时显示通用提示 */
  function computeRecipeTools() {
    if (!this.activeRecipe || !this.activeRecipe.tools || this.activeRecipe.tools.length === 0) {
      return "常规家常厨具";
    }
    return this.activeRecipe.tools.join("、");
  }

  return {
    data: createCookingState,
    watch: {
      activeTab: closeGuideVideo,
      currentStepIndex: showStepStart,
      focusCooking: showStepStart,
      activeRecipeId: closeGuideVideo
    },
    computed: {
      activeRecipe: computeActiveRecipe,
      cookingNote: cookingNote,
      preparedCount: preparedCount,
      activeCredit: activeCredit,
      activeRecipeGuide: computeActiveRecipeGuide,
      guideVideoLink: computeGuideVideoLink,
      guideVideoPlayer: computeGuideVideoPlayer,
      activeRecipeMatchScore: computeActiveRecipeMatchScore,
      activeRecipeCost: computeActiveRecipeCost,
      activeNutrition: computeActiveNutrition,
      measuredIngredients: computeMeasuredIngredients,
      activeStep: computeActiveStep,
      stepAdditions: stepAdditions,
      recipeTools: computeRecipeTools
    },
    methods: {
      handleOpenRecipe: methodOpenRecipe,
      beginNote: beginNote,
      saveNote: saveNote,
      closeNote: closeNote,
      jumpToDirections: jumpToDirections,
      handleToggleGuideVideo: methodToggleGuideVideo,
      handleSaveDefaultServings: methodSaveDefaultServings,
      getUtensilSvg: methodGetUtensilSvg,
      handleOpenUtensilPopup: methodOpenUtensilPopup,
      handleCloseUtensilPopup: methodCloseUtensilPopup,
      isPrepChecked: methodIsPrepChecked,
      handleTogglePrepChecked: methodTogglePrepChecked
    }
  };
}
