/* 自创菜在本机试配，用户确认后才交给现有私房菜编辑器 */
function createStudioView() {
  var servingChoices = STUDIO_SERVING;

  /* 初始选项与草稿只在当前页面保留 */
  function studioState() {
    return {
      studioMode: "ai",
      studioMain: "",
      studioSide: "",
      studioSauce: "",
      studioServing: servingChoices[0],
      servingChoices: servingChoices
    };
  }

  /* 从食材和调料的实际编号排除用户忌口 */
  function studioOptions() {
    var sources = collectSauces(this.modernRecipes);
    var avoid = this.userTasteProfile.avoidIngredientIds;
    var options = { mains: [], sides: [], sauces: [], sources: sources };
    for (var main of STUDIO_MAINS) {
      if (!avoid.includes(kitchenIngredientId(main.name))) {
        options.mains.push(main);
      }
    }
    for (var side of STUDIO_SIDES) {
      if (!avoid.includes(kitchenIngredientId(side.name))) {
        options.sides.push(side);
      }
    }
    for (var sauce of STUDIO_SAUCES) {
      if (!sources.has(sauce.source) || !options.mains.length || !options.sides.length) {
        continue;
      }
      var sample = composeStudioDish(options.mains[0], options.sides[0], sauce, servingChoices[0], sources.get(sauce.source));
      if (!hasAvoidedIngredient(sample, avoid)) {
        options.sauces.push(sauce);
      }
    }
    return options;
  }

  /* 选中项变动后重新计算两人份，所有步骤和原料同时更新 */
  function studioDraft() {
    var options = this.studioOptions;
    var main = findStudioChoice(options.mains, "name", this.studioMain);
    var side = findStudioChoice(options.sides, "name", this.studioSide);
    var sauce = findStudioChoice(options.sauces, "title", this.studioSauce);
    if (!main || !side || !sauce) {
      return null;
    }
    var dish = composeStudioDish(main, side, sauce, this.studioServing, options.sources.get(sauce.source));
    if (hasAvoidedIngredient(dish, this.userTasteProfile.avoidIngredientIds)) {
      return null;
    }
    return dish;
  }

  /* 标明碗汁所参考的菜名，方便用户对照原做法 */
  function studioReference() {
    var sauce = findStudioChoice(this.studioOptions.sauces, "title", this.studioSauce);
    if (!sauce) {
      return "";
    }
    return this.studioOptions.sources.get(sauce.source).dish.name;
  }

  /* 按选项文字查找配置，选择因忌口失效时不自动换成其他菜 */
  function findStudioChoice(options, field, value) {
    for (var option of options) {
      if (option[field] === value) {
        return option;
      }
    }
    return null;
  }

  /* 先用冰箱里的食材，库存不足时仍可手动选其他组合 */
  function firstFood(options, stock, selected) {
    for (var food of options) {
      if (selected.includes(food.name)) {
        return food.name;
      }
    }
    for (var item of options) {
      if (stock[kitchenIngredientId(item.name)] > 0) {
        return item.name;
      }
    }
    if (options.length) {
      return options[0].name;
    }
    return "";
  }

  /* 保留刚才试配的内容，第一次打开才根据手头的食材选择 */
  function openStudio() {
    this.cancelCreation();
    this.requestAll();
    var options = this.studioOptions;
    if (!this.studioDraft) {
      var stock = {};
      if (this.personalized) {
        stock = this.stockIndex;
      }
      this.studioMain = firstFood(options.mains, stock, this.creationFoods);
      this.studioSide = firstFood(options.sides, stock, this.creationFoods);
      if (options.sauces.length) {
        this.studioSauce = options.sauces[0].title;
      }
    }
    this.studioMode = "local";
  }

  /* 候选中至少有两个选项时，不重复上一项 */
  function another(options, field, current) {
    var choices = [];
    for (var option of options) {
      if (option[field] !== current) {
        choices.push(option[field]);
      }
    }
    if (!choices.length) {
      return current;
    }
    return choices[Math.floor(Math.random() * choices.length)];
  }

  /* 固定手头的主料，只换配菜和调味 */
  function shuffleStudio() {
    this.studioSide = another(this.studioOptions.sides, "name", this.studioSide);
    this.studioSauce = another(this.studioOptions.sauces, "title", this.studioSauce);
  }

  /* 预览不写入库，编辑器最终保存时分配一个全新编号 */
  function editCreation(draft) {
    if (!draft) {
      return;
    }
    var recipe = clonePlainData(draft);
    this.handleOpenCreateRecipe();
    this.editorForm = createEditorFormFromRecipe(recipe);
    this.aiAssist.dishName = recipe.name;
  }

  /* 公开库分批载入，首批到达后才有可用的碗汁配方 */
  function selectAvailableSauce(options) {
    if (this.studioMode === "local" && !this.studioSauce && options.sauces.length) {
      this.studioSauce = options.sauces[0].title;
    }
  }

  return {
    data: studioState,
    computed: { studioOptions: studioOptions, studioDraft: studioDraft, studioReference: studioReference },
    watch: { studioOptions: selectAvailableSauce },
    methods: {
      openStudio: openStudio,
      shuffleStudio: shuffleStudio,
      editCreation: editCreation
    }
  };
}
