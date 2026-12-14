/* 组装菜谱编辑和参考做法的 Vue 配置，供主页面组合使用 */
function createEditorView() {
  // 封面缩放宽度按像素计，压缩质量取 0 到 1 之间的数
  var coverMaxWidth = 640;
  var coverQuality = 0.82;
  var initialForm = "";
  var confirmingExit = false;

  /* 记录打开后的完整初稿，包含从自创页带过来的内容 */
  function rememberEditor(open) {
    initialForm = "";
    if (open) {
      initialForm = JSON.stringify(this.editorForm);
    }
  }

  /* 遮罩、叉号和系统返回键都要先检查用户是否改过菜谱 */
  async function mayCloseEditor() {
    if (confirmingExit) {
      return false;
    }
    var form = this.editorForm;
    if (initialForm && initialForm !== JSON.stringify(form)) {
      confirmingExit = true;
      try {
        await vant.showConfirmDialog({
          title: "菜谱还没保存", message: "退出后会丢弃这次修改",
          cancelButtonText: "继续编辑", confirmButtonText: "放弃修改"
        });
      } catch (cancelled) {
        return false;
      } finally {
        confirmingExit = false;
      }
    }
    return form === this.editorForm;
  }

  /* 系统返回键和弹窗本身使用同一份确认逻辑 */
  async function closeEditor() {
    if (await this.mayCloseEditor()) {
      this.showEditorPopup = false;
    }
  }
  var editLabels = { title: "编辑菜谱", action: "编辑", detail: "编辑菜谱" };
  var adaptLabels = { title: "改编为私房菜", action: "改编", detail: "改编私房菜" };

  /* 自创菜已有完整步骤，编辑时直接显示配方 */
  function editingStudioDraft() {
    var dish = this.editorForm.originalDish;
    return Boolean(dish && dish.flavorTags && dish.flavorTags.includes("自创"));
  }

  /* 初次打开时创建菜谱编辑和参考做法的页面状态 */
  function createEditorState() {
    return {
      showEditorPopup: false,
      editorMode: "create",
      editorLimits: EDITOR_DEFAULTS,
      editorForm: createBlankEditorForm(),
      aiAssist: createRecipeSearchState(""),
      recipeSearchLimit: SEARCH_RULES.editor.inputChars,
      difficultyOptions: DIFFICULTY_CHOICES
    };
  }

  /* 返回编辑中的教程，供用户检查或移除当前参考素材 */
  function computeEditorRecipeGuide() {
    return findRecipeGuide(this.editorForm);
  }

  /*
   * 计算编辑器弹窗标题
   */
  function computeEditorPopupTitle() {
    if (this.editorMode === "edit") {
      return "编辑菜谱";
    }
    return "新建私房菜谱";
  }

  /*
   * 判断菜谱能否直接编辑，初始菜谱保留编辑功能
   * 参数 recipe 为菜谱对象
   * 返回布尔值
   */
  function methodIsUserEditableRecipe(recipe) {
    if (!recipe || !recipe.id) {
      return false;
    }
    return findRecipeInList(this.recipes, recipe.id) !== null;
  }

  /* 同时核对初始编号和当前厨房的私房菜标记，改过名字的初始菜仍不能删除 */
  function canDeleteRecipe(id) {
    if (!id || findRecipeInList(RECIPES_DATA, id)) {
      return false;
    }
    var dish = findRecipeInList(this.recipes, id);
    return Boolean(dish && dish.isCustom === true);
  }

  /* 根据菜谱是否属于个人菜谱库，决定编辑入口的三个文案 */
  function getEditLabels(recipe) {
    if (this.isUserEditableRecipe(recipe)) {
      return editLabels;
    }
    return adaptLabels;
  }

  /* 创建空的搜谱状态，dishName 是默认用于搜谱的菜名 */
  function createRecipeSearchState(dishName) {
    return {
      dishName: dishName,
      materialsText: "",
      loading: false,
      requestNumber: 0,
      result: null
    };
  }

  /*
   * 打开新建私房菜弹层
   */
  function methodOpenCreateRecipe() {
    this.editorMode = "create";
    this.editorForm = createBlankEditorForm();
    this.aiAssist = createRecipeSearchState("");
    this.showEditorPopup = true;
  }

  /*
   * 打开编辑已有菜谱弹层
   * 参数 recipe 为源菜谱对象
   */
  function methodOpenEditRecipe(recipe) {
    this.editorMode = "edit";
    var source = findRecipeInList(this.recipes, recipe.id) || recipe;
    this.editorForm = createEditorFormFromRecipe(source);
    this.aiAssist = createRecipeSearchState(source.name);
    this.showEditorPopup = true;
  }

  /*
   * 搜索相似菜谱，搜索结果由用户确认后再填入编辑器
   */
  function methodRunAiRecipeResolve() {
    if (this.loadedLibraries < 2 && !this.libraryError) {
      this.requestAll();
      vant.showToast("正在加载完整菜谱，请稍后搜索");
      return;
    }
    var search = this.aiAssist;
    var name = markdownText(search.dishName);
    if (!name) {
      name = markdownText(this.editorForm.name);
    }
    var materials = markdownText(search.materialsText);
    if (!name && !materials) {
      vant.showToast("请输入菜名或手头食材");
      return;
    }

    search.result = null;
    search.loading = true;
    search.requestNumber = search.requestNumber + 1;
    var requestNumber = search.requestNumber;
    var app = this;
    var recipeList = [];
    var editingId = this.editorForm.editingId;
    /* 编辑已有菜谱时，避免把这道菜本身当成新的搜索结果 */
    for (var index = 0; index < this.recipes.length; index = index + 1) {
      var recipe = this.recipes[index];
      if (recipe.id !== editingId) {
        recipeList.push(recipe);
      }
    }

    /* 仅显示本次编辑中最新的结果，避免旧请求覆盖后来填写的内容 */
    function showRecipeSearchResult(result) {
      var isCurrentSearch = app.aiAssist === search && search.requestNumber === requestNumber;
      if (!app.showEditorPopup || !isCurrentSearch) {
        return;
      }
      search.loading = false;
      search.result = result;
    }

    requestSimilarRecipe(name, materials, recipeList, showRecipeSearchResult);
  }

  /* 菜名或食材有改动时清除旧结果，等待用户用新内容搜索 */
  function methodClearRecipeSearch() {
    this.aiAssist.requestNumber = this.aiAssist.requestNumber + 1;
    this.aiAssist.loading = false;
    this.aiAssist.result = null;
  }

  /* 将确认使用的草稿填入表单并保留已上传的封面 */
  function methodApplyRecipeSearch() {
    var result = this.aiAssist.result;
    if (!result || !result.ok) {
      return;
    }
    var currentForm = this.editorForm;
    var form = createEditorFormFromAiDraft(result.recipeDraft, currentForm.editingId);
    if (currentForm.image) {
      form.image = currentForm.image;
    }
    this.editorForm = form;
    this.aiAssist.result = null;
    vant.showToast("已填入做法，可以调整后保存");
  }

  /* 移除正在编辑的参考素材，保留已填写的食材和步骤 */
  function methodRemoveRecipeGuide() {
    this.editorForm.guideKey = "";
  }

  /*
   * 压缩用户上传的本地菜品照片到合适分辨率后写入表单（避免超出本地存储容量）
   * page 是当前页面，form 是上传时的表单，rawDataUrl 是图片内容
   */
  function compressAndApplyUploadedCover(page, form, rawDataUrl) {
    var img = new window.Image();

    /* 图片加载期间可能已经打开了其他表单，只更新原来的表单 */
    function onCoverImageLoaded() {
      if (page.editorForm !== form) {
        return;
      }
      var maxWidth = coverMaxWidth;
      var targetWidth = img.width;
      var targetHeight = img.height;
      if (targetWidth > maxWidth) {
        targetHeight = Math.round((targetHeight * maxWidth) / targetWidth);
        targetWidth = maxWidth;
      }
      var canvas = window.document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      var ctx2d = canvas.getContext("2d");
      ctx2d.drawImage(img, 0, 0, targetWidth, targetHeight);
      page.editorForm.image = canvas.toDataURL("image/jpeg", coverQuality);
    }

    /* 无法压缩时保留原图 */
    function onCoverImageError() {
      if (page.editorForm === form) {
        page.editorForm.image = rawDataUrl;
      }
    }

    img.onload = onCoverImageLoaded;
    img.onerror = onCoverImageError;
    img.src = rawDataUrl;
  }

  /*
   * 处理菜谱编辑页中的本地菜品实拍图上传
   * 参数 event 为文件选择变更事件
   */
  function methodHandleEditorCoverUpload(event) {
    var files = event.target.files;
    if (!files || files.length === 0) {
      return;
    }
    var reader = new window.FileReader();

    var page = this;
    var form = this.editorForm;

    /* 读取成功后再压缩封面 */
    function onFileReadComplete(loadEvt) {
      var resultDataUrl = loadEvt.target.result;
      if (resultDataUrl) {
        compressAndApplyUploadedCover(page, form, resultDataUrl);
      }
    }

    reader.onload = onFileReadComplete;
    reader.readAsDataURL(files[0]);
  }

  /*
   * 根据当前菜名、风味标签和食材清单匹配对应的暖意水彩品类封面
   */
  function methodAiGenerateDishCover() {
    var targetName = markdownText(this.editorForm.name);
    if (targetName.length === 0) {
      targetName = markdownText(this.aiAssist.dishName);
    }
    if (targetName.length === 0) {
      vant.showToast("请先填菜名");
      return;
    }
    this.editorForm.image = selectCoverImageForDraft(
      targetName,
      this.editorForm.flavorTagsText,
      this.editorForm.ingredients
    );
  }

  /*
   * 获取编辑弹层难度按钮类型
   * 参数 diffVal 为难度等级
   * 返回按钮类型字符串
   */
  function methodGetDifficultyBtnType(diffVal) {
    if (this.editorForm.difficulty === diffVal) {
      return "primary";
    }
    return "default";
  }

  /*
   * 设置编辑弹层菜谱难度
   * 参数 diffVal 为难度数字，diffLabel 为难度中文名
   */
  function methodSelectEditorDifficulty(diffVal, diffLabel) {
    this.editorForm.difficulty = diffVal;
    this.editorForm.difficultyLabel = diffLabel;
  }

  /*
   * 在编辑器中追加一行食材
   */
  function methodAddEditorIngredient() {
    this.editorForm.ingredients.push({
      name: "",
      grams: null,
      isMain: false
    });
  }

  /*
   * 移除编辑器中指定食材行
   * 参数 rowIndex 为行下标
   */
  function methodRemoveEditorIngredient(rowIndex) {
    if (this.editorForm.ingredients.length <= 1) {
      vant.showToast("至少保留一项食材");
      return;
    }
    this.editorForm.ingredients.splice(rowIndex, 1);
  }

  /*
   * 在编辑器中追加一个步骤
   */
  function methodAddEditorStep() {
    this.editorForm.steps.push({
      title: "",
      heat: "",
      action: "",
      timerSeconds: 0
    });
  }

  /*
   * 移除编辑器中指定步骤行
   * 参数 rowIndex 为步骤下标
   */
  function methodRemoveEditorStep(rowIndex) {
    if (this.editorForm.steps.length <= 1) {
      vant.showToast("至少保留一个烹饪步骤");
      return;
    }
    this.editorForm.steps.splice(rowIndex, 1);
  }

  /* 查找已有菜谱，找不到时将公开菜谱的改编作为私房菜保存 */
  function methodSaveRecipeEditor() {
    var checked = normalizeRecipeEditorForm(this.editorForm);
    if (!checked.valid) {
      vant.showToast(checked.errorMessage);
      return;
    }

    var recipe = null;
    if (this.editorMode === "edit") {
      recipe = findRecipeInList(this.recipes, this.editorForm.editingId);
    }
    var isNew = !recipe;
    if (isNew) {
      recipe = {
        id: "custom_" + newKitchenId(),
        isCustom: true,
        tasteVector: checked.data.tasteVector
      };
    }

    // 先准备副本。只有存储成功后才替换列表，重试时不会留下重复记录
    var next = this.recipes.slice();
    if (isNew) {
      next.unshift(recipe);
    } else {
      var index = next.indexOf(recipe);
      recipe = clonePlainData(recipe);
      next[index] = recipe;
    }
    applyRecipeFields(recipe, checked.data);
    if (!saveUserRecipesList(next)) {
      vant.showToast("菜谱未保存，请检查本机空间");
      return;
    }
    this.recipes = next;
    if (this.editorForm.tutorialResult) {
      this.editorForm.tutorialResult.tutorialId = recipe.id;
    }
    this.showEditorPopup = false;
    if (isNew) {
      this.handleOpenRecipe(recipe.id);
      vant.showToast("已保存私房菜「" + recipe.name + "」");
      return;
    }
    vant.showToast("已保存「" + recipe.name + "」的修改");
  }

  /* 删除指定菜谱后，如果用户正在查看它，就切回第一道菜 */
  function executeRecipeDeletionById(page, recipeId) {
    // 确认框打开期间可能切换账号，实际写入前重新核对当前菜谱
    if (!page.canDeleteRecipe(recipeId)) {
      return;
    }
    if (page.recipes.length <= 1) {
      vant.showToast("请至少保留一道菜谱");
      return;
    }
    var nextList = [];
    var index = 0;
    for (index = 0; index < page.recipes.length; index = index + 1) {
      if (page.recipes[index].id !== recipeId) {
        nextList.push(page.recipes[index]);
      }
    }
    if (!saveUserRecipesList(nextList)) {
      return;
    }
    page.recipes = nextList;

    if (page.activeRecipeId === recipeId && page.recipes.length > 0) {
      page.activeRecipeId = page.recipes[0].id;
      page.currentStepIndex = 0;
    }
    page.showEditorPopup = false;
    vant.showToast("已删除该菜谱");
  }

  /* 先确认再删除，避免误触时丢失私房菜 */
  function methodRequestDeleteRecipe(recipe) {
    if (!recipe || !this.canDeleteRecipe(recipe.id)) {
      return;
    }
    var session = activeKitchen;
    var page = this;
    var targetId = recipe.id;
    var message = "删除「" + recipe.name + "」吗？";
    if (activeKitchen && recipe.isCustom) {
      message = "删除「" + recipe.name + "」？其他设备也会删除";
    }
    confirmChange("删除菜谱", message, "确认删除", confirmDeleteCurrentRecipe);

    /* 等待确认期间即使切换了菜谱，仍按原来的编号删除 */
    function confirmDeleteCurrentRecipe() {
      if (activeKitchen === session) {
        executeRecipeDeletionById(page, targetId);
      }
    }
  }

  /*
   * 在编辑弹窗内触发删除当前菜谱
   */
  function methodDeleteFromEditor() {
    var target = findRecipeInList(this.recipes, this.editorForm.editingId);
    if (target) {
      this.handleRequestDeleteRecipe(target);
    }
  }

  /* 只替换初始菜谱，按确认时的最新列表保留私房菜 */
  function methodRestoreDefaultRecipes() {
    var page = this;
    var owner = activeKitchen;
    var message = "仅恢复内置菜谱的原始做法，私房菜和收藏会保留";
    confirmChange("恢复内置菜谱", message, "确认恢复", confirmRestoreBuiltin);

    /* 复制一份默认菜谱，后续编辑不会修改原始数据 */
    function confirmRestoreBuiltin() {
      if (owner !== activeKitchen) {
        vant.showToast("厨房已切换，请重新确认");
        return;
      }
      var original = [];
      for (var dish of page.recipes) {
        if (!findRecipeInList(RECIPES_DATA, dish.id)) {
          original.push(dish);
        }
      }
      original = original.concat(clonePlainData(RECIPES_DATA));
      if (!saveUserRecipesList(original)) {
        vant.showToast("恢复失败，请检查可用空间");
        return;
      }
      page.recipes = original;
      if (findRecipeInList(RECIPES_DATA, page.activeRecipeId)) {
        page.currentStepIndex = 0;
      }
      vant.showToast("已恢复内置精选菜谱");
    }
  }

  return {
    data: createEditorState,
    watch: { showEditorPopup: rememberEditor },
    computed: {
      editorRecipeGuide: computeEditorRecipeGuide,
      editingStudioDraft: editingStudioDraft,
      editorPopupTitle: computeEditorPopupTitle
    },
    methods: {
      closeEditor: closeEditor,
      mayCloseEditor: mayCloseEditor,
      isUserEditableRecipe: methodIsUserEditableRecipe,
      canDeleteRecipe: canDeleteRecipe,
      handleOpenCreateRecipe: methodOpenCreateRecipe,
      handleOpenEditRecipe: methodOpenEditRecipe,
      handleRunAiRecipeResolve: methodRunAiRecipeResolve,
      handleClearRecipeSearch: methodClearRecipeSearch,
      handleApplyRecipeSearch: methodApplyRecipeSearch,
      handleRemoveRecipeGuide: methodRemoveRecipeGuide,
      handleEditorCoverUpload: methodHandleEditorCoverUpload,
      handleAiGenerateDishCover: methodAiGenerateDishCover,
      getDifficultyBtnType: methodGetDifficultyBtnType,
      handleSelectEditorDifficulty: methodSelectEditorDifficulty,
      handleAddEditorIngredient: methodAddEditorIngredient,
      handleRemoveEditorIngredient: methodRemoveEditorIngredient,
      handleAddEditorStep: methodAddEditorStep,
      handleRemoveEditorStep: methodRemoveEditorStep,
      handleSaveRecipeEditor: methodSaveRecipeEditor,
      handleRequestDeleteRecipe: methodRequestDeleteRecipe,
      handleDeleteFromEditor: methodDeleteFromEditor,
      handleRestoreDefaultRecipes: methodRestoreDefaultRecipes,
      getEditLabels: getEditLabels
    }
  };
}
