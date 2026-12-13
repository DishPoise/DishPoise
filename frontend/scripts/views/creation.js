/* 自创页独立管理原料、偏好和临时草稿，不把生成请求写入厨房数据 */
function createCreationView() {
  var running = null;
  var splitFoods = /[、，,\s；;]+/;

  /* 每次打开应用从空表单开始，切换底部栏目仍可回来继续 */
  function creationState() {
    return {
      creationRules: CREATION_RULES,
      creationPhone: Boolean(getAndroidBridge()),
      creationKey: "",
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

  /* 冰箱中的原料排在常用食材前，只展示名字，不发送整份库存 */
  function suggestedFoods() {
    var names = [];
    for (var item of this.stock) {
      if (item.grams > 0) {
        names.push(item.name);
      }
    }
    var seen = new Set();
    var choices = [];
    for (var name of names.concat(CREATION_RULES.quickFoods)) {
      if (creationAvoided(name, this.userTasteProfile.avoidIngredientIds)) {
        continue;
      }
      var food = creationFood(name);
      if (!seen.has(food.id)) {
        choices.push(name);
        seen.add(food.id);
      }
    }
    return choices;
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
  }

  /* 支持一次加入多个食材，校验通过后一起加入，重复名称只保留一次 */
  function addCreationFoods() {
    var input = this.creationInput.trim();
    if (!input) {
      return true;
    }
    var next = this.creationFoods.slice();
    for (var name of input.split(splitFoods)) {
      if (!name) {
        continue;
      }
      if (!validCreationName(name)) {
        this.creationMessage = "请只填写食材名称，每种最多 " + CREATION_RULES.maxName + " 个字";
        return false;
      }
      if (creationAvoided(name, this.userTasteProfile.avoidIngredientIds)) {
        this.creationMessage = name + " 和当前忌口冲突，请换一种食材";
        return false;
      }
      if (!selectedCreationName(next, name)) {
        next.push(name);
      }
    }
    if (next.length > CREATION_RULES.maxFoods) {
      this.creationMessage = "一次最多选 " + CREATION_RULES.maxFoods + " 种食材";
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
        this.creationMessage = "这一项最多选 " + limit + " 种";
        return;
      }
      list.push(value);
    }
    this.clearCreationResult();
  }

  /* 保存一个与界面独立的请求副本，防止生成期间数据跟着表单改变 */
  function currentSelection(cuisine) {
    return {
      ingredients: this.creationFoods.slice(),
      cuisine: cuisine,
      style: CREATION_RULES.styles[cuisine] || "",
      flavors: this.creationFlavors.slice(),
      idea: this.creationIdea.trim(),
      avoid: this.avoidedIngredientLabels.slice()
    };
  }

  /* 本机模型偶尔漏标克数，允许本机重做一次，手机不会自动追加付费请求 */
  async function createOne(selection, request) {
    var raw;
    if (this.creationPhone) {
      raw = await generateOnPhone(selection, this.creationKey);
    } else {
      raw = await generateOnComputer(selection, request);
    }
    if (request.signal.aborted) {
      return null;
    }
    try {
      return buildCreationDraft(raw, selection, this.userTasteProfile.avoidIngredientIds);
    } catch (error) {
      if (this.creationPhone || !raw || raw.error) {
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
      this.creationMessage = "先加一种想吃的食材";
      return false;
    }
    if (!this.creationStyles.length && !this.creationFlavors.length && !this.creationIdea.trim()) {
      this.creationMessage = "选个菜系、口味，或写下你的想法";
      return false;
    }
    if (this.creationPhone && !this.creationKey.trim()) {
      this.creationMessage = "请填写自己的 DeepSeek API 密钥，也可以用离线试配";
      this.$refs.providerKey.focus();
      return false;
    }
    return true;
  }

  /* 一次只请求一道，多道中已有成功结果时继续保留 */
  async function generateCreation() {
    if (!this.readyForCreation()) {
      return;
    }
    var kitchen = activeKitchen;
    var styles = this.creationStyles.slice();
    if (!styles.length) {
      styles.push("");
    }
    this.creationResults = [];
    this.creationNumber = 0;
    this.creationBusy = true;
    var request = new AbortController();
    running = request;
    var failures = [];
    try {
      for (var cuisine of styles) {
        this.creationNumber = this.creationNumber + 1;
        var selection = this.currentSelection(cuisine);
        var label = cuisine || "这道菜";
        this.creationMessage = "正在设计" + label + "，请稍候";
        try {
          var recipe = await this.createOne(selection, request);
          if (running !== request) {
            return;
          }
          this.creationResults.push({ label: cuisine, recipe: recipe, tutorialId: "" });
          if (this.creationResults.length === 1) {
            this.$nextTick(this.showCreationResult);
          }
        } catch (error) {
          if (running !== request) {
            return;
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
      this.creationMessage = "已停止等待";
    }
  }

  /* 清空试配材料和口味，密钥由单独的清除按钮处理 */
  function resetCreation() {
    this.clearCreationResult();
    this.creationInput = "";
    this.creationFoods = [];
    this.creationStyles = [];
    this.creationFlavors = [];
    this.creationIdea = "";
  }

  /* 退出账号或卸载页面时释放临时密钥和本次创作 */
  function releaseCreation() {
    this.resetCreation();
    this.creationKey = "";
  }

  return {
    data: creationState,
    computed: {
      visibleCuisines: visibleCuisines,
      suggestedFoods: suggestedFoods,
      creationButton: creationButton
    },
    beforeUnmount: releaseCreation,
    watch: {
      "accountState.username": releaseCreation,
      kitchenEnabled: resetCreation,
      avoidedSummaryText: resetCreation
    },
    methods: {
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
