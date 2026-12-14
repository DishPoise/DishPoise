/* 菜谱草稿、表单校验和可编辑字段 */
// 私房菜时长按分钟计，单步倒计时按秒计，食材用量按克计，火候说明按字符计
var EDITOR_DEFAULTS = {
  cookMinutes: 15,
  mainIngredientCount: 2,
  minMinutes: 3,
  maxMinutes: 1440,
  minGrams: 1,
  maxGrams: 3000,
  maxStepSeconds: 86400,
  heatChars: 30
};

// 新建菜谱没有评分记录，先按风味标签估算。明确写出的不辣或微辣最后生效
var DRAFT_TASTE = {
  initial: { savory: 76, spicy: 25, sweetSour: 35, light: 66, wokAroma: 64 },
  spicy: { spicy: 86, light: 34, wokAroma: 88 },
  sweetSour: 88,
  light: { light: 90, spicy: 12 },
  noChili: 0,
  mildChili: 40,
  stirFried: 92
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
    ingredients: [{ name: "", grams: null, isMain: true }],
    steps: [{ title: "", heat: "", action: "", timerSeconds: 0 }]
  };
}

/* 为表单复制食材，用量缺失时给出可以调整的初始值 */
function copyEditorIngredients(recipe) {
  var ingredientCopies = [];
  var index = 0;
  for (index = 0; index < recipe.ingredients.length; index = index + 1) {
    var ingredient = recipe.ingredients[index];
    var displayName = ingredient.name;
    if (!displayName && ingredient.id) {
      displayName = findIngredientDisplayName(ingredient.id);
    }
    /* 来源未标注的克重留空，改编时仍可查看原始单位 */
    ingredientCopies.push({
      amountText: ingredient.amountText || "",
      id: ingredient.id,
      name: ingredient.nameMarkdown || displayName,
      originalName: displayName,
      avoidGroup: ingredient.avoidGroup || "",
      grams: ingredient.grams,
      isMain: Boolean(ingredient.isMain)
    });
  }

  return ingredientCopies;
}

/* 复制源菜谱的步骤，视频菜谱从空白步骤开始编辑 */
function copyEditorSteps(recipe) {
  var stepCopies = [];
  var index = 0;
  for (index = 0; index < recipe.steps.length; index = index + 1) {
    var step = recipe.steps[index];
    stepCopies.push({
      title: step.titleMarkdown || step.title,
      heat: step.heatMarkdown || step.heat || "",
      action: step.actionMarkdown || step.action,
      timerSeconds: Number(step.timerSeconds) || 0
    });
  }
  if (stepCopies.length === 0) {
    stepCopies.push({ title: "", heat: "", action: "", timerSeconds: 0 });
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
    name: recipe.nameMarkdown || recipe.name,
    image: resolveRecipeDisplayImage(recipe),
    cookMinutes: resolvedMinutes,
    difficulty: resolvedDifficulty,
    difficultyLabel: recipe.difficultyLabel || "新手",
    flavorTagsText: recipe.tagsMarkdown || resolvedTags.join(" "),
    ingredients: copyEditorIngredients(recipe),
    steps: copyEditorSteps(recipe),
    originalDish: recipe
  };
}

/*
 * 根据风味标签文本估算五维风味向量，用于新建私房菜的契合度计算
 * 参数 tags 为风味标签数组
 * 返回五维风味对象
 */
function inferTasteVectorFromTags(tags) {
  var joined = tags.join(" ");
  var vector = Object.assign({}, DRAFT_TASTE.initial);
  if (joined.includes("辣") && !joined.includes("不辣") && !joined.includes("微辣")) {
    Object.assign(vector, DRAFT_TASTE.spicy);
  }
  if (joined.indexOf("甜") >= 0 || joined.indexOf("酸") >= 0) {
    vector.sweetSour = DRAFT_TASTE.sweetSour;
  }
  if (joined.indexOf("清淡") >= 0 || joined.indexOf("低卡") >= 0 || joined.indexOf("蒸") >= 0) {
    Object.assign(vector, DRAFT_TASTE.light);
  }
  if (joined.includes("不辣")) {
    vector.spicy = DRAFT_TASTE.noChili;
  } else if (joined.includes("微辣")) {
    vector.spicy = DRAFT_TASTE.mildChili;
  }
  if (joined.indexOf("锅气") >= 0 || joined.indexOf("爆炒") >= 0) {
    vector.wokAroma = DRAFT_TASTE.stirFried;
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
    var ingredientName = markdownText(row.name);
    if (ingredientName.length === 0) {
      ingredientName = findIngredientDisplayName(row.id);
    }
    var resolvedId = resolveIngredientIdByName(ingredientName, index + 1);
    var isMain = index < EDITOR_DEFAULTS.mainIngredientCount;
    if (row.id && row.originalName === ingredientName) {
      resolvedId = row.id;
      isMain = row.isMain;
    }
    var avoidGroup = "";
    if (typeof INGREDIENT_AVOID_GROUPS === "object" && INGREDIENT_AVOID_GROUPS[resolvedId]) {
      avoidGroup = INGREDIENT_AVOID_GROUPS[resolvedId];
    }
    if (row.avoidGroup && row.originalName === ingredientName) {
      avoidGroup = row.avoidGroup;
    }
    var ingredient = {
      id: resolvedId,
      avoidGroup: avoidGroup,
      name: ingredientName,
      grams: safeGrams,
      amountText: row.amountText || "",
      isMain: isMain
    };
    storeMarkdown(ingredient, "name", row.name);
    builtIngredients.push(ingredient);
  }

  return builtIngredients;
}

/* 食材总量改动后按原配方分摊，最后一次加入的量用差值消除舍入误差 */
function redistributeIngredient(source, original, item, steps) {
  if (!item.grams || !original.grams) {
    return false;
  }
  var previous = 0;
  var assigned = 0;
  for (var index = 0; index < source.steps.length; index = index + 1) {
    var part = source.steps[index].addGrams;
    if (!part || !part[item.id]) {
      continue;
    }
    previous = Math.round((previous + part[item.id]) * 100) / 100;
    var subtotal = scaleIngredientGrams(previous, original.grams, item.grams);
    var amount = Math.round((subtotal - assigned) * 100) / 100;
    if (amount <= 0) {
      return false;
    }
    var before = item.name + " " + part[item.id] + " 克";
    var after = item.name + " " + amount + " 克";
    var step = steps[index];
    step.action = step.action.replace(before, after);
    if (step.actionMarkdown) {
      step.actionMarkdown = step.actionMarkdown.replace(before, after);
      if (markdownText(step.actionMarkdown) !== step.action) {
        delete step.actionMarkdown;
      }
    }
    step.addGrams[item.id] = amount;
    assigned = subtotal;
  }
  return previous === original.grams;
}

/* 只有食材与原操作仍能对应时才复用分次用量，文字和数据一起更新 */
function restoreStepPortions(source, ingredients, steps) {
  if (!source || ingredients.length !== source.ingredients.length || steps.length !== source.steps.length) {
    return;
  }
  for (var index = 0; index < ingredients.length; index = index + 1) {
    var original = source.ingredients[index];
    var item = ingredients[index];
    if (item.id !== original.id || item.name !== original.name) {
      return;
    }
  }
  var next = clonePlainData(steps);
  for (var row = 0; row < next.length; row = row + 1) {
    var previous = source.steps[row];
    if (next[row].action !== previous.action) {
      return;
    }
    if (previous.sauce) {
      next[row].sauce = previous.sauce;
    }
    if (previous.addGrams) {
      next[row].addGrams = clonePlainData(previous.addGrams);
    }
    if (previous.clips && previous.heat === next[row].heat) {
      next[row].clips = previous.clips.slice();
    }
  }
  for (var position = 0; position < ingredients.length; position = position + 1) {
    var oldItem = source.ingredients[position];
    var newItem = ingredients[position];
    if (oldItem.grams !== newItem.grams && !redistributeIngredient(source, oldItem, newItem, next)) {
      return;
    }
  }
  for (var stepIndex = 0; stepIndex < steps.length; stepIndex = stepIndex + 1) {
    steps[stepIndex] = next[stepIndex];
  }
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
    var stepTitle = markdownText(step.title);
    if (stepTitle.length === 0) {
      stepTitle = "步骤 " + String(index + 1);
    }
    var stepAction = markdownText(step.action);
    var confirmText = "完成本步";
    if (seconds > 0) {
      confirmText = "开始计时 · " + formatClockSeconds(seconds);
    }
    var saved = {
      title: stepTitle,
      heat: markdownText(step.heat),
      action: stepAction,
      timerSeconds: seconds,
      confirmLabel: confirmText,
      parallelTip: ""
    };
    storeMarkdown(saved, "title", step.title);
    storeMarkdown(saved, "heat", step.heat);
    storeMarkdown(saved, "action", step.action);
    builtSteps.push(saved);
  }
  return builtSteps;
}

/*
 * 把编辑弹层表单标准化转换为可入库的菜谱字段对象
 * 参数 editorForm 为编辑弹层表单对象
 * 返回包含校验结果与规范字段的对象
 */
function normalizeRecipeEditorForm(editorForm) {
  var cleanName = markdownText(editorForm.name);
  if (cleanName.length === 0) {
    return { valid: false, errorMessage: "请先填写菜品名称" };
  }

  if (!editorForm.ingredients.length || !editorForm.steps.length) {
    return { valid: false, errorMessage: "至少填一种食材和一个步骤" };
  }
  for (var item of editorForm.ingredients) {
    if (!markdownText(item.name)) {
      return { valid: false, errorMessage: "请填写食材名称或移除空行" };
    }
  }
  for (var index = 0; index < editorForm.steps.length; index = index + 1) {
    var step = editorForm.steps[index];
    if (!markdownText(step.action)) {
      var message = "请填写第 " + (index + 1) + " 步的具体做法";
      return { valid: false, errorMessage: message };
    }
  }

  var parsedTags = splitFlavorTags(markdownText(editorForm.flavorTagsText));
  if (parsedTags.length === 0) {
    parsedTags.push("家常");
  }

  var builtIngredients = normalizeEditorIngredients(editorForm.ingredients);
  var builtSteps = normalizeEditorSteps(editorForm.steps);
  restoreStepPortions(editorForm.originalDish, builtIngredients, builtSteps);
  var resolvedImage = String(editorForm.image || "").trim();
  if (resolvedImage.length === 0 || isLegacySvgCoverUrl(resolvedImage)) {
    resolvedImage = selectCoverImageForDraft(cleanName, parsedTags.join(" "), builtIngredients);
  }

  var result = {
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
  storeMarkdown(result.data, "name", editorForm.name);
  storeMarkdown(result.data, "tags", editorForm.flavorTagsText);
  return result;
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
  storeMarkdown(recipe, "name", fields.nameMarkdown);
  storeMarkdown(recipe, "tags", fields.tagsMarkdown);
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
