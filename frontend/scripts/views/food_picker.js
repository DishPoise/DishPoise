/* 同一类食材未必能互换，只合并创作时可以直接通用的名称 */
function creationNameKey(name) {
  if (Object.prototype.hasOwnProperty.call(CREATION_NAMES, name)) {
    return CREATION_NAMES[name];
  }
  if (Object.prototype.hasOwnProperty.call(CREATION_FOOD_ALIASES, name)) {
    return CREATION_FOOD_ALIASES[name];
  }
  return normalizeSearchWords(name);
}

/* 比较常用别名，选过西红柿后不再重复添加番茄 */
function selectedCreationName(names, value) {
  var key = creationNameKey(value);
  for (var name of names) {
    if (creationNameKey(name) === key) {
      return name;
    }
  }
  return "";
}

/* 从库存和食材目录中移除忌口、重复项和不能用于创作的名称 */
function availableCreationFoods(names, avoid) {
  var seen = new Set();
  var foods = [];
  for (var name of names) {
    if (creationAvoided(name, avoid)) {
      continue;
    }
    var key = creationNameKey(name);
    if (!seen.has(key)) {
      seen.add(key);
      foods.push(name);
    }
  }
  return foods;
}

/* 比较输入词和食材名称，同时识别西红柿、马铃薯等常用别名 */
function matchesFoodSearch(name, query) {
  if (name.includes(query)) {
    return true;
  }
  return creationNameKey(name).includes(creationNameKey(query));
}

/* 管理分类、跨分类搜索以及确认前的选择 */
function createFoodPickerView() {
  /* 单独保存面板状态，取消时保留原来的菜系和原料 */
  function pickerState() {
    return {
      foodPickerOpen: false,
      foodSearch: "",
      foodSection: "",
      pendingFoods: [],
      pickerNotice: ""
    };
  }

  /* 冰箱里只列出还有余量的食材 */
  function fridgeFoods() {
    var names = [];
    for (var item of this.stock) {
      if (item.grams > 0) {
        names.push(item.name);
      }
    }
    return availableCreationFoods(names, this.userTasteProfile.avoidIngredientIds);
  }

  /* 将冰箱放在最前，常用区固定高度，其余选项留给分类面板 */
  function suggestedFoods() {
    var names = this.fridgeFoods.concat(CREATION_RULES.quickFoods);
    var foods = availableCreationFoods(names, this.userTasteProfile.avoidIngredientIds);
    return foods.slice(0, CREATION_RULES.quickFoods.length);
  }

  /* 按当前忌口生成分类，冰箱为空时省略这个入口 */
  function foodSections() {
    var sections = [];
    if (this.fridgeFoods.length) {
      sections.push({ label: "我的冰箱", foods: this.fridgeFoods });
    }
    for (var group of CREATION_FOOD_GROUPS) {
      var foods = availableCreationFoods(group.foods, this.userTasteProfile.avoidIngredientIds);
      if (foods.length) {
        sections.push({ label: group.label, foods: foods });
      }
    }
    return sections;
  }

  /* 搜索会遍历所有分类，冰箱中已有的原料只显示一次 */
  function visibleFoods() {
    var query = markdownText(this.foodSearch);
    var results = [];
    for (var section of this.foodSections) {
      if (!query && section.label === this.foodSection) {
        return section.foods;
      }
      if (!query) {
        continue;
      }
      for (var name of section.foods) {
        if (matchesFoodSearch(name, query)) {
          results.push(name);
        }
      }
    }
    return availableCreationFoods(results, this.userTasteProfile.avoidIngredientIds);
  }

  /* 每次打开都取最新的清单，防止取消过的原料重新出现 */
  function openFoodPicker() {
    this.pendingFoods = this.creationFoods.slice();
    this.foodSection = this.foodSections[0].label;
    this.foodSearch = "";
    this.pickerNotice = "";
    this.foodPickerOpen = true;
  }

  /* 在不同类别间切换时从第一行开始看 */
  function pickSection(label) {
    this.foodSection = label;
    this.pickerNotice = "";
  }

  /* 已选的可以再次点掉，满额时仍可移除和搜索 */
  function togglePendingFood(name) {
    this.pickerNotice = "";
    var selected = selectedCreationName(this.pendingFoods, name);
    if (selected) {
      this.pendingFoods.splice(this.pendingFoods.indexOf(selected), 1);
      return;
    }
    if (this.pendingFoods.length >= CREATION_RULES.maxFoods) {
      this.pickerNotice = "最多选 " + CREATION_RULES.maxFoods + " 种，先去掉一种再选";
      return;
    }
    this.pendingFoods.push(name);
    this.$nextTick(showLastSelection.bind(this));
  }

  /* 食材较多时让最后选中的一项出现在可见范围内 */
  function showLastSelection() {
    var basket = this.$refs.foodBasket;
    if (basket) {
      basket.scrollLeft = basket.scrollWidth;
    }
  }

  /* 清空暂选列表后，用户仍能取消整次更改 */
  function clearPendingFoods() {
    this.pendingFoods = [];
    this.pickerNotice = "";
  }

  /* 没改动时保留现有教程预览 */
  function confirmFoods() {
    if (this.pendingFoods.join("、") !== this.creationFoods.join("、")) {
      this.clearCreationResult();
      this.creationFoods = this.pendingFoods.slice();
    }
    this.foodPickerOpen = false;
  }

  /* 关闭面板、切换厨房或修改忌口时丢弃暂存的选择 */
  function discardFoodPicker() {
    this.foodPickerOpen = false;
    this.pendingFoods = [];
    this.pickerNotice = "";
    this.foodSearch = "";
  }

  return {
    data: pickerState,
    computed: {
      fridgeFoods: fridgeFoods,
      suggestedFoods: suggestedFoods,
      foodSections: foodSections,
      visibleFoods: visibleFoods
    },
    watch: {
      "accountState.username": discardFoodPicker,
      kitchenEnabled: discardFoodPicker,
      avoidedSummaryText: discardFoodPicker
    },
    methods: {
      openFoodPicker: openFoodPicker,
      pickSection: pickSection,
      togglePendingFood: togglePendingFood,
      clearPendingFoods: clearPendingFoods,
      confirmFoods: confirmFoods,
      discardFoodPicker: discardFoodPicker
    }
  };
}
