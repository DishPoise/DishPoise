/* 自创页独立管理原料、偏好和临时草稿，不把生成请求写入厨房数据 */
function createCreationView() {
  // 一次输入整行食材的字符上限，拆分后再检查每个食材的长度
  var foodInputChars = 160;
  // 用户可以用中英文标点或空格分隔多种食材
  var splitFoods = /[、，,\s；;]+/;
  var running = null;
  var quotaRequest = null;
  var pendingLogin = null;
  var recentDishes = new Map();

  /* 每次打开应用从空表单开始，切换底部栏目仍可回来继续 */
  function creationState() {
    return {
      creationRules: CREATION_RULES,
      foodInputChars: foodInputChars,
      creationPhone: Boolean(getAndroidBridge()),
      creationQuota: null,
      quotaMessage: "",
      creationInput: "",
      creationFoods: [],
      creationStyles: [],
      creationFlavors: [],
      creationIdea: "",
      creationResults: [],
      creationNumber: 0,
      creationBusy: false,
      creationMessage: "",
      moreStyles: false
    };
  }

  /* 展开时显示全部菜系，收起后仍能看到已选的其他菜系 */
  function visibleCuisines() {
    var styles = CREATION_RULES.cuisines;
    if (this.moreStyles) {
      return styles;
    }
    var result = styles.slice(0, CREATION_RULES.initialCuisines);
    for (var name of this.creationStyles) {
      if (!result.includes(name)) {
        result.push(name);
      }
    }
    return result;
  }

  /* 多菜系时依次出菜，没选菜系时单独按口味或备注创作 */
  function creationButton() {
    if (this.creationStyles.length > 1) {
      return "生成 " + this.creationStyles.length + " 道菜";
    }
    return "生成一道菜";
  }

  /* 每次编辑都移除旧预览，防止把上一次生成的菜误当成新结果 */
  function clearCreationResult() {
    if (this.creationBusy) {
      this.cancelCreation();
    }
    this.creationResults = [];
    this.creationMessage = "";
    if (this.creationQuota) {
      this.quotaMessage = "";
    }
  }

  /* 支持一次加入多个食材，校验通过后一起加入，重复名称只保留一次 */
  function addCreationFoods() {
    var input = markdownText(this.creationInput);
    if (!input) {
      return true;
    }
    var next = this.creationFoods.slice();
    for (var name of input.split(splitFoods)) {
      if (!name) {
        continue;
      }
      if (!validCreationName(name)) {
        vant.showToast("请只填写食材名称，每种最多 " + CREATION_RULES.maxName + " 个字");
        return false;
      }
      if (creationAvoided(name, this.userTasteProfile.avoidIngredientIds)) {
        vant.showToast(name + " 和当前忌口冲突，请换一种食材");
        return false;
      }
      if (!selectedCreationName(next, name)) {
        next.push(name);
      }
    }
    if (next.length > CREATION_RULES.maxFoods) {
      vant.showToast("一次最多选 " + CREATION_RULES.maxFoods + " 种食材");
      return false;
    }
    this.clearCreationResult();
    this.creationFoods = next;
    this.creationInput = "";
    return true;
  }

  /* 再次点击同一项即可取消，辣度相互冲突时沿用最后一次选择 */
  function toggleCreationOption(list, value, limit) {
    if (this.creationBusy) {
      return;
    }
    var current = value;
    if (list === this.creationFoods) {
      current = selectedCreationName(list, value) || value;
    }
    var index = list.indexOf(current);
    if (index >= 0) {
      list.splice(index, 1);
    } else {
      if (list === this.creationFlavors && value.includes("辣")) {
        for (var selected of list) {
          if (selected.includes("辣")) {
            list.splice(list.indexOf(selected), 1);
            break;
          }
        }
      }
      if (list.length >= limit) {
        vant.showToast("这一项最多选 " + limit + " 种");
        return;
      }
      list.push(value);
    }
    this.clearCreationResult();
  }

  /* 保存一个与界面独立的请求副本，防止生成期间数据跟着表单改变 */
  function currentSelection(cuisine) {
    var idea = markdownText(this.creationIdea);
    // 明确告诉模型可以自行搭配，保留用户手写的其他要求
    if (!cuisine && !this.creationFlavors.length && !idea) {
      idea = "菜系和口味不限，主料只用已选食材，可加必要的调料";
    }
    return {
      ingredients: this.creationFoods.slice(),
      cuisine: cuisine,
      style: CREATION_RULES.styles[cuisine] || "",
      flavors: this.creationFlavors.slice(),
      idea: idea,
      avoid: this.avoidedIngredientLabels.slice()
    };
  }

  /* 只在登录用户打开创作页时查询次数，不触发模型调用 */
  async function refreshCreationQuota() {
    if (!this.creationPhone || this.activeTab !== "studio" || !this.accountState.isLoggedIn) {
      return;
    }
    if (this.creationBusy || this.studioMode !== "ai" || quotaRequest) {
      return;
    }
    var request = new AbortController();
    quotaRequest = request;
    try {
      var result = await this.useCloudCreation({ operation: "quota" }, request);
      if (!request.signal.aborted) {
        this.creationQuota = result.quota;
        this.quotaMessage = "";
      }
    } catch (error) {
      if (!request.signal.aborted) {
        this.creationQuota = null;
        this.quotaMessage = error.message;
      }
    } finally {
      if (quotaRequest === request) {
        quotaRequest = null;
      }
    }
  }

  /* 不让稍早的额度查询覆盖刚生成后的剩余次数 */
  function cancelQuotaQuery() {
    if (quotaRequest) {
      quotaRequest.abort();
      quotaRequest = null;
    }
  }

  /* 多菜系生成前只查询余额，用户确认后才发送第一道配方 */
  async function confirmBatch(styles, request) {
    var count = styles.length;
    try {
      var result = await this.useCloudCreation({ operation: "quota" }, request);
      if (request.signal.aborted) {
        return false;
      }
      this.creationQuota = result.quota;
      this.quotaMessage = "";
    } catch (error) {
      if (!request.signal.aborted) {
        this.creationQuota = null;
        this.quotaMessage = error.message || "暂时无法核对剩余次数";
      }
      return false;
    }
    var quota = this.creationQuota;
    var message = styles.join("、") + "各做一道。";
    if (quota.unlimited) {
      message = message + "创作次数不限，将依次请求 " + count + " 道";
    } else {
      if (quota.remaining < count) {
        this.quotaMessage = "今天还可创作 " + quota.remaining + " 道，请减少菜系或改用离线试配";
        return false;
      }
      message = message + "今天还可创作 " + quota.remaining + " 道，本次最多用 " + count + " 次";
    }
    try {
      await vant.showConfirmDialog({
        title: "确认生成 " + count + " 道菜？", message: message,
        cancelButtonText: "重新选择", confirmButtonText: "确认生成"
      });
      return !request.signal.aborted;
    } catch (cancelled) {
      return false;
    }
  }

  /* 重复点击时复用本次登录期间最近的合格结果 */
  async function makeCloudDish(selection, request) {
    var key = JSON.stringify(selection);
    var cached = recentDishes.get(key);
    if (cached && Date.now() - cached.created < CREATION_CACHE_MS) {
      return cached.recipe;
    }
    var result = await this.useCloudCreation(selection, request);
    if (request.signal.aborted) {
      return null;
    }
    this.creationQuota = result.quota;
    this.quotaMessage = "";
    var recipe = buildCreationDraft(result.recipe, selection, this.userTasteProfile.avoidIngredientIds);
    recentDishes.set(key, { recipe: recipe, created: Date.now() });
    return recipe;
  }

  /* 本机模型偶尔漏标克数，允许本机重做一次，手机不会自动追加付费请求 */
  async function createOne(selection, request) {
    if (this.creationPhone) {
      return makeCloudDish.call(this, selection, request);
    }
    var raw = await generateOnComputer(selection, request);
    if (request.signal.aborted) {
      return null;
    }
    try {
      return buildCreationDraft(raw, selection, this.userTasteProfile.avoidIngredientIds);
    } catch (error) {
      if (!raw || raw.error) {
        throw error;
      }
      this.creationMessage = "正在重新核对用量和做法";
      var corrected = Object.assign({}, selection, { correction: error.message });
      raw = await generateOnComputer(corrected, request);
      if (request.signal.aborted) {
        return null;
      }
      return buildCreationDraft(raw, selection, this.userTasteProfile.avoidIngredientIds);
    }
  }

  /* 先核对表单，避免无效输入触发模型调用 */
  function readyForCreation() {
    if (this.creationBusy || !this.addCreationFoods()) {
      return false;
    }
    if (!this.creationFoods.length) {
      vant.showToast("先加一种想吃的食材");
      return false;
    }
    try {
      checkCreationInput(this.creationFoods, this.creationFlavors, this.userTasteProfile.avoidIngredientIds);
    } catch (error) {
      vant.showToast(error.message);
      return false;
    }
    return true;
  }

  /* 一次只请求一道，多道中已有成功结果时继续保留 */
  async function generateCreation() {
    if (!this.readyForCreation()) {
      return;
    }
    if (this.creationPhone && !this.accountState.isLoggedIn) {
      pendingLogin = {
        input: this.creationInput,
        ingredients: this.creationFoods.slice(),
        styles: this.creationStyles.slice(),
        flavors: this.creationFlavors.slice(),
        idea: this.creationIdea
      };
      this.openAccountSettings();
      return;
    }
    cancelQuotaQuery();
    var kitchen = activeKitchen;
    var styles = this.creationStyles.slice();
    if (!styles.length) {
      styles.push("");
    }
    this.creationNumber = 0;
    this.creationBusy = true;
    var request = new AbortController();
    running = request;
    var failures = [];
    try {
      if (this.creationPhone && styles.length > 1) {
        var confirmed = await confirmBatch.call(this, styles, request);
        if (!confirmed || running !== request || kitchen !== activeKitchen) {
          return;
        }
      }
      this.creationResults = [];
      for (var cuisine of styles) {
        if (this.creationPhone && styles.length > 1 && !this.creationQuota.unlimited && this.creationQuota.remaining < 1) {
          this.quotaMessage = "今天的次数已用完，已生成的菜谱已保留";
          break;
        }
        this.creationNumber = this.creationNumber + 1;
        var selection = this.currentSelection(cuisine);
        var label = cuisine || "这道菜";
        this.creationMessage = "正在设计" + label + "，请稍候";
        try {
          var recipe = await this.createOne(selection, request);
          if (running !== request) {
            return;
          }
          var style = cuisine || selection.flavors.join(" · ") || "自由搭配";
          this.creationResults.push({ label: style, recipe: recipe, tutorialId: "" });
          if (this.creationResults.length === 1) {
            this.$nextTick(this.showCreationResult);
          }
        } catch (error) {
          if (running !== request) {
            return;
          }
          if (this.creationPhone) {
            this.creationQuota = null;
            this.quotaMessage = "";
          }
          // 次数提示跟随下次云端查询刷新，避免开通不限次后仍显示旧的限制
          if (error.quotaExceeded) {
            this.quotaMessage = error.message;
            break;
          }
          failures.push(label + " · " + (error.message || "未能完成生成"));
          if (this.creationPhone || error.serviceUnavailable || request.signal.aborted) {
            break;
          }
        }
      }
      this.creationMessage = failures.join(" / ");
      if (running === request && kitchen === activeKitchen) {
        this.finishTutorials(styles.length === 1);
      }
    } finally {
      if (running === request) {
        running = null;
        this.creationBusy = false;
      }
    }
  }

  /* 只有停留在 AI 创作页时才把第一道结果滚到眼前 */
  function showCreationResult() {
    if (this.activeTab === "studio" && this.studioMode === "ai" && this.$refs.creationOutput) {
      this.$refs.creationOutput.scrollIntoView({ block: "start" });
    }
  }

  /* 停止排队并忽略已发出请求的迟到响应 */
  function cancelCreation() {
    if (running) {
      running.abort();
      running = null;
      this.creationBusy = false;
      this.creationMessage = "";
      var message = "已停止等待";
      if (this.creationPhone) {
        if (!this.creationQuota || !this.creationQuota.unlimited) {
          this.creationQuota = null;
          message = "已停止等待，已提交的菜谱仍可能占用次数";
        }
      }
      vant.showToast(message);
    }
  }

  /* 清空试配材料和口味 */
  function resetCreation() {
    this.clearCreationResult();
    this.creationInput = "";
    this.creationFoods = [];
    this.creationStyles = [];
    this.creationFlavors = [];
    this.creationIdea = "";
  }

  /* 账号变化时清空上一个人的结果和剩余次数 */
  function releaseCreation() {
    cancelQuotaQuery();
    recentDishes.clear();
    this.resetCreation();
    this.creationQuota = null;
    this.quotaMessage = "";
  }

  /* 从创作页登录成功后恢复选项，仍由本人点击生成 */
  function resumeCreation(draft) {
    if (!draft || !this.accountState.isLoggedIn) {
      return;
    }
    this.activeTab = "studio";
    this.creationInput = draft.input;
    this.creationStyles = draft.styles;
    this.creationFlavors = draft.flavors;
    this.creationIdea = draft.idea;
    for (var food of draft.ingredients) {
      if (!creationAvoided(food, this.userTasteProfile.avoidIngredientIds)) {
        this.creationFoods.push(food);
      } else {
        vant.showToast("已去掉和当前账号忌口冲突的食材");
      }
    }
  }

  /* 离开登录页面后不再为其他登录请求保留食材 */
  function closeLogin(page) {
    if (page !== "account" && !this.accountState.isLoggedIn) {
      pendingLogin = null;
    }
  }

  /* 登录恢复可能晚于页面打开，等账号准备好再查额度 */
  function accountChanged() {
    releaseCreation.call(this);
    if (pendingLogin && this.accountState.isLoggedIn) {
      var draft = pendingLogin;
      pendingLogin = null;
      this.$nextTick(resumeCreation.bind(this, draft));
    }
    this.refreshCreationQuota();
  }

  return {
    data: creationState,
    computed: {
      visibleCuisines: visibleCuisines,
      creationButton: creationButton
    },
    beforeUnmount: releaseCreation,
    watch: {
      "accountState.username": accountChanged,
      profileSubPage: closeLogin,
      activeTab: refreshCreationQuota,
      offlineKitchenOpen: refreshCreationQuota,
      studioMode: refreshCreationQuota,
      kitchenEnabled: resetCreation,
      avoidedSummaryText: resetCreation
    },
    methods: {
      refreshCreationQuota: refreshCreationQuota,
      selectedCreationName: selectedCreationName,
      addCreationFoods: addCreationFoods,
      toggleCreationOption: toggleCreationOption,
      clearCreationResult: clearCreationResult,
      currentSelection: currentSelection,
      readyForCreation: readyForCreation,
      createOne: createOne,
      generateCreation: generateCreation,
      showCreationResult: showCreationResult,
      cancelCreation: cancelCreation,
      resetCreation: resetCreation
    }
  };
}
