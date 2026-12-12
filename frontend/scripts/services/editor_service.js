/* 菜谱草稿、表单校验和可编辑字段 */
var EDITOR_DEFAULTS = {
  cookMinutes: 15,
  mainIngredientCount: 2,
  suggestedStepSeconds: 180
};

var DIFFICULTY_CHOICES = [
  { value: 1, label: "新手" },
  { value: 2, label: "适中" },
  { value: 3, label: "进阶" }
];

/*
 * 构造一份空白的新建菜谱表单草稿
 * 返回可供编辑弹层绑定的表单对象
 */
function createBlankEditorForm() {
  return {
    editingId: "",
    guideKey: "",
    videoId: "",
    name: "",
    image: "",
    cookMinutes: EDITOR_DEFAULTS.cookMinutes,
    difficulty: 1,
    difficultyLabel: "新手",
    flavorTagsText: "家常 下饭",
    ingredients: [
      { id: "tomato", name: "番茄", grams: 260, isMain: true },
      { id: "egg", name: "鲜鸡蛋", grams: 120, isMain: true },
      { id: "salt", name: "食盐", grams: 3, isMain: false }
    ],
    steps: [
      { title: "备料切配", heat: "常温备料", action: "洗净并切好主要食材。", timerSeconds: 0 },
      { title: "下锅翻炒", heat: "中大火", action: "热油下锅翻炒均匀调味出锅。", timerSeconds: 90 }
    ]
  };
}

/* 为表单复制食材，用量缺失时给出可以调整的初始值 */
function copyEditorIngredients(recipe) {
  var ingredientCopies = [];
  var index = 0;
  for (index = 0; index < recipe.ingredients.length; index = index + 1) {
    var ingredient = recipe.ingredients[index];
    var displayName = ingredient.name;
    if (!displayName) {
      displayName = findIngredientDisplayName(ingredient.id);
    }
    /* 来源未标注的克重留空，改编时仍可查看原始单位 */
    ingredientCopies.push({
      amountText: ingredient.amountText || "",
      id: ingredient.id,
      name: displayName,
      grams: ingredient.grams,
      isMain: Boolean(ingredient.isMain)
    });
  }

  return ingredientCopies;
}

/* 复制源菜谱的步骤，没有文字步骤时为编辑器准备两条可修改的提示 */
function copyEditorSteps(recipe) {
  var stepCopies = [];
  var index = 0;
  for (index = 0; index < recipe.steps.length; index = index + 1) {
    var step = recipe.steps[index];
    stepCopies.push({
      title: step.title,
      heat: step.heat || "",
      action: step.action,
      timerSeconds: Number(step.timerSeconds) || 0
    });
  }
  if (stepCopies.length === 0) {
    stepCopies.push({
      title: "备料洗切",
      heat: "常温备料",
      action: "备齐" + recipe.name + "所需食材并清洗切配。",
      timerSeconds: 0
    });
    stepCopies.push({
      title: "按步骤烹调",
      heat: "中大火",
      action: "参考教学视频或个人习惯下锅翻炒煮熟即可出锅。",
      timerSeconds: EDITOR_DEFAULTS.suggestedStepSeconds
    });
  }
  return stepCopies;
}

/*
 * 将已有菜谱对象深拷贝转换为编辑弹层表单对象
 * 参数 recipe 为源菜谱对象
 * 返回表单草稿对象
 */
function createEditorFormFromRecipe(recipe) {
  var resolvedDifficulty = recipe.difficulty;
  if (!resolvedDifficulty) {
    resolvedDifficulty = 1;
  }
  var resolvedMinutes = recipe.cookMinutes;
  if (!resolvedMinutes || resolvedMinutes <= 0) {
    resolvedMinutes = EDITOR_DEFAULTS.cookMinutes;
  }
  var resolvedTags = ["家常", "下饭"];
  if (Array.isArray(recipe.flavorTags) && recipe.flavorTags.length > 0) {
    resolvedTags = recipe.flavorTags;
  }

  return {
    editingId: recipe.id,
    guideKey: resolveRecipeGuideKey(recipe),
    videoId: recipe.videoId || "",
    name: recipe.name,
    image: resolveRecipeDisplayImage(recipe),
    cookMinutes: resolvedMinutes,
    difficulty: resolvedDifficulty,
    difficultyLabel: recipe.difficultyLabel || "新手",
    flavorTagsText: resolvedTags.join(" "),
    ingredients: copyEditorIngredients(recipe),
    steps: copyEditorSteps(recipe)
  };
}

/*
 * 根据风味标签文本估算五维风味向量，用于新建私房菜的契合度计算
 * 参数 tags 为风味标签数组
 * 返回五维风味对象
 */
function inferTasteVectorFromTags(tags) {
  var joined = tags.join(" ");
  var vector = {
    savory: 76,
    spicy: 25,
    sweetSour: 35,
    light: 66,
    wokAroma: 64
  };
  if (joined.indexOf("辣") >= 0) {
    vector.spicy = 86;
    vector.light = 34;
    vector.wokAroma = 88;
  }
  if (joined.indexOf("甜") >= 0 || joined.indexOf("酸") >= 0) {
    vector.sweetSour = 88;
  }
  if (joined.indexOf("清淡") >= 0 || joined.indexOf("低卡") >= 0 || joined.indexOf("蒸") >= 0) {
    vector.light = 90;
    vector.spicy = 12;
  }
  if (joined.indexOf("锅气") >= 0 || joined.indexOf("爆炒") >= 0) {
    vector.wokAroma = 92;
  }
  return vector;
}

/* 根据表单中的食材名和克重返回标准食材列表，供忌口筛选和用量换算 */
function normalizeEditorIngredients(rows) {
  var builtIngredients = [];
  var index = 0;
  for (index = 0; index < rows.length; index = index + 1) {
    var row = rows[index];
    var safeGrams = Number(row.grams);
    if (!Number.isFinite(safeGrams) || safeGrams <= 0) {
      safeGrams = null;
    }
    var ingredientName = String(row.name || "").trim();
    if (ingredientName.length === 0) {
      ingredientName = findIngredientDisplayName(row.id);
    }
    var resolvedId = resolveIngredientIdByName(ingredientName, index + 1);
    var avoidGroup = "";
    if (typeof INGREDIENT_AVOID_GROUPS === "object" && INGREDIENT_AVOID_GROUPS[resolvedId]) {
      avoidGroup = INGREDIENT_AVOID_GROUPS[resolvedId];
    }
    builtIngredients.push({
      id: resolvedId,
      avoidGroup: avoidGroup,
      name: ingredientName,
      grams: safeGrams,
      amountText: row.amountText || "",
      isMain: index < EDITOR_DEFAULTS.mainIngredientCount
    });
  }

  return builtIngredients;
}

/* 将表单步骤转换成跟做时需要的文字和计时信息 */
function normalizeEditorSteps(rows) {
  var builtSteps = [];
  var index = 0;
  for (index = 0; index < rows.length; index = index + 1) {
    var step = rows[index];
    var seconds = Number(step.timerSeconds);
    if (isNaN(seconds) || seconds < 0) {
      seconds = 0;
    }
    var stepTitle = String(step.title || "").trim();
    if (stepTitle.length === 0) {
      stepTitle = "步骤 " + String(index + 1);
    }
    var stepAction = String(step.action || "").trim();
    if (stepAction.length === 0) {
      stepAction = "按习惯完成本步烹调。";
    }
    var confirmText = "完成本步";
    if (seconds > 0) {
      confirmText = "开始计时 · " + formatClockSeconds(seconds);
    }
    builtSteps.push({
      title: stepTitle,
      heat: step.heat || "",
      action: stepAction,
      timerSeconds: seconds,
      confirmLabel: confirmText,
      parallelTip: ""
    });
  }
  return builtSteps;
}

/*
 * 把编辑弹层表单标准化转换为可入库的菜谱字段对象
 * 参数 editorForm 为编辑弹层表单对象
 * 返回包含校验结果与规范字段的对象
 */
function normalizeRecipeEditorForm(editorForm) {
  var cleanName = String(editorForm.name || "").trim();
  if (cleanName.length === 0) {
    return { valid: false, errorMessage: "请先填写菜品名称" };
  }

  var parsedTags = splitFlavorTags(editorForm.flavorTagsText);
  if (parsedTags.length === 0) {
    parsedTags.push("家常");
  }

  var builtIngredients = normalizeEditorIngredients(editorForm.ingredients);
  var builtSteps = normalizeEditorSteps(editorForm.steps);
  var resolvedImage = String(editorForm.image || "").trim();
  if (resolvedImage.length === 0 || isLegacySvgCoverUrl(resolvedImage)) {
    resolvedImage = selectCoverImageForDraft(cleanName, parsedTags.join(" "), builtIngredients);
  }

  return {
    valid: true,
    errorMessage: "",
    data: {
      name: cleanName,
      guideKey: resolveRecipeGuideKey(editorForm),
      videoId: editorForm.videoId || "",
      image: resolvedImage,
      cookMinutes: Number(editorForm.cookMinutes) || EDITOR_DEFAULTS.cookMinutes,
      difficulty: editorForm.difficulty,
      difficultyLabel: editorForm.difficultyLabel,
      flavorTags: parsedTags,
      tasteVector: inferTasteVectorFromTags(parsedTags),
      ingredients: builtIngredients,
      steps: builtSteps
    }
  };
}

/*
 * 将 AI 识别搜谱返回的草稿转换为编辑器表单对象，同时保留当前正在编辑的编号
 * 参数 aiDraft 为 AI 识别返回的菜谱草稿，currentEditingId 为当前编辑菜谱编号
 * 返回完整表单对象
 */
function createEditorFormFromAiDraft(aiDraft, currentEditingId) {
  var form = createEditorFormFromRecipe(aiDraft);
  form.editingId = currentEditingId || "";
  return form;
}

/* 把校验后的表单内容写入菜谱，保留编号、来源和已有的口味向量 */
function applyRecipeFields(recipe, fields) {
  recipe.name = fields.name;
  recipe.image = fields.image;
  recipe.cookMinutes = fields.cookMinutes;
  recipe.difficulty = fields.difficulty;
  recipe.difficultyLabel = fields.difficultyLabel;
  recipe.flavorTags = fields.flavorTags;
  recipe.ingredients = fields.ingredients;
  recipe.steps = fields.steps;
  recipe.guideKey = fields.guideKey;
  recipe.videoId = fields.videoId;
}
