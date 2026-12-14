/* 按菜名和食材查找相似菜谱，或根据技法起草做法 */
// 搜谱按主料、菜名、技法和完整步骤加分。填了菜名但没匹配到时，至少要命中指定数量的主料
var RECIPE_SIMILARITY = {
  minNameChars: 2,
  minMainMatches: 2,
  ingredientPoints: 4,
  namePoints: 4,
  techniquePoints: 1,
  stepsPoints: 2
};

// 未匹配到做法时只给出可编辑的步骤标题
var DRAFT_TECHNIQUES = {
  steam: "上锅蒸制", stew: "炖煮", bake: "烘烤",
  salad: "拌匀", pan: "平底锅煎制", stirfry: "下锅翻炒"
};

var BUILTIN_RECIPE_ALIASES = [
  { recipeId: "tomato_egg", aliases: ["番茄炒蛋", "西红柿炒蛋", "番茄鸡蛋", "西红柿炒鸡蛋", "番茄蛋"] },
  { recipeId: "steamed_bass", aliases: ["清蒸鲈鱼", "清蒸鱼", "葱油鲈鱼"] },
  { recipeId: "garlic_broccoli", aliases: ["虾仁西兰花", "蒜蓉西兰花", "西兰花炒虾仁", "虾仁西蓝花"] },
  { recipeId: "spicy_pork", aliases: ["青椒炒肉", "青椒肉丝", "辣椒炒肉"] }
];

/*
 * 将用户输入的自定义材料文本按常见分隔符拆分为干净的材料名数组
 * 参数 rawText 为输入字符串
 * 返回去重去空后的材料名称数组
 */
function splitCustomMaterialsText(rawText) {
  var cleaned = String(rawText || "").trim();
  if (cleaned.length === 0) {
    return [];
  }
  var rawParts = cleaned.split(/[\s,，、+;；/]+/);
  var result = [];
  var idx = 0;
  for (idx = 0; idx < rawParts.length; idx = idx + 1) {
    var part = rawParts[idx].trim();
    if (part.length > 0 && result.indexOf(part) < 0) {
      result.push(part);
    }
  }
  return result;
}

/*
 * 根据菜名和材料关键词识别最适合的烹调技法，用于起草烹饪步骤
 * 参数 dishName 为菜名，materialsList 为材料名称数组
 * 返回技法标识符
 */
function detectCookingTechnique(dishName, materialsList) {
  var text = dishName + " " + materialsList.join(" ");
  if (text.indexOf("蒸") >= 0) {
    return "steam";
  }
  if (text.indexOf("炖") >= 0 || text.indexOf("煲") >= 0 || text.indexOf("汤") >= 0 || text.indexOf("煮") >= 0) {
    return "stew";
  }
  if (text.indexOf("烤") >= 0 || text.indexOf("焗") >= 0) {
    return "bake";
  }
  if (text.indexOf("拌") >= 0 || text.indexOf("沙拉") >= 0) {
    return "salad";
  }
  if (text.indexOf("煎") >= 0 || text.indexOf("饼") >= 0) {
    return "pan";
  }
  return "stirfry";
}

/* 把常见食材别名换成标准叫法，方便比较材料和菜名 */
function normalizeSearchIngredientName(name) {
  var text = String(name || "").trim();
  var normalized = text.replace(/西红柿/g, "番茄");
  normalized = normalized.replace(/西兰花/g, "西蓝花");
  normalized = normalized.replace(/鸡中翅|翅中/g, "鸡翅");
  normalized = normalized.replace(/马铃薯/g, "土豆");
  if (typeof INGREDIENT_ALIAS_MAP === "object" && INGREDIENT_ALIAS_MAP[normalized]) {
    normalized = INGREDIENT_ALIAS_MAP[normalized];
  }
  return normalized;
}

/*
 * 计算一组材料与候选菜谱食材的命中数量
 * 参数 materialsList 为用户输入的材料数组，recipeIngredients 为菜谱食材数组
 * 返回命中数量
 */
function countMatchedMaterials(materialsList, recipeIngredients) {
  var hits = 0;
  for (var materialIndex = 0; materialIndex < materialsList.length; materialIndex = materialIndex + 1) {
    var materialName = normalizeSearchIngredientName(materialsList[materialIndex]);
    for (var ingredientIndex = 0; ingredientIndex < recipeIngredients.length; ingredientIndex = ingredientIndex + 1) {
      var ingredientName = normalizeSearchIngredientName(recipeIngredients[ingredientIndex].name);
      if (ingredientName.indexOf(materialName) >= 0 || materialName.indexOf(ingredientName) >= 0) {
        hits = hits + 1;
        break;
      }
    }
  }
  return hits;
}

/* 按来源保留原来的检索顺序。离线菜谱分批加载，尚未读到的库稍后再查 */
function searchSources(existingRecipes) {
  var sources = [
    { recipes: existingRecipes, label: "相似菜谱" },
    { recipes: AI_EXTENDED_RECIPE_KB, label: "相似菜谱" }
  ];
  if (typeof RECIPE_CURATED_LIBRARY !== "undefined") {
    sources.push({ recipes: RECIPE_CURATED_LIBRARY, label: "精选做法" });
  }
  if (typeof RECIPE_SEARCH_POOL !== "undefined") {
    sources.push({ recipes: RECIPE_SEARCH_POOL, label: "相似做法" });
  }
  return sources;
}

/* 先跨库找完整标题，再找旧名，避免输入快手版时被鲜汁版的通用别名截走 */
function searchCatalogOrKnowledgeBase(cleanName, existingRecipes) {
  if (!cleanName) {
    return null;
  }
  var sources = searchSources(existingRecipes);
  for (var source of sources) {
    for (var recipe of source.recipes) {
      if (recipe.name === cleanName) {
        return { sourceLabel: source.label, recipe: recipe };
      }
    }
  }
  for (var library of sources) {
    for (var item of library.recipes) {
      if (item.aliases && item.aliases.includes(cleanName)) {
        return { sourceLabel: library.label, recipe: item };
      }
    }
  }

  // 用户会在常见菜名前后写上口味、配料或做法
  for (var group of BUILTIN_RECIPE_ALIASES) {
    for (var alias of group.aliases) {
      if (cleanName.includes(alias)) {
        var match = findRecipeInList(existingRecipes, group.recipeId);
        if (match) {
          return { sourceLabel: "相似菜谱", recipe: match };
        }
      }
    }
  }
  for (var entry of AI_EXTENDED_RECIPE_KB) {
    for (var alternate of entry.aliases || []) {
      if (cleanName.includes(alternate)) {
        return { sourceLabel: "相似菜名", recipe: entry };
      }
    }
  }
  for (var collection of sources) {
    for (var dish of collection.recipes) {
      if (!canRecommendRecipe(dish)) {
        continue;
      }
      var shortName = recipeBaseTitle(dish.name);
      if (dish.name.includes(cleanName) || (shortName.length >= RECIPE_SIMILARITY.minNameChars && cleanName.includes(shortName))) {
        return { sourceLabel: collection.label, recipe: dish };
      }
    }
  }
  return null;
}

/*
 * 汇总全部现代双层菜谱建立统一检索字典，兼容招牌菜、精选库与扩展检索池
 * 返回按编号索引的菜谱字典与数组
 */
function buildRecipeSearchCatalog() {
  var knownRecipes = RECIPES_DATA.slice(0);
  knownRecipes = knownRecipes.concat(AI_EXTENDED_RECIPE_KB);
  if (typeof RECIPE_CURATED_LIBRARY !== "undefined" && Array.isArray(RECIPE_CURATED_LIBRARY)) {
    knownRecipes = knownRecipes.concat(RECIPE_CURATED_LIBRARY);
  }
  if (typeof RECIPE_SEARCH_POOL !== "undefined" && Array.isArray(RECIPE_SEARCH_POOL)) {
    knownRecipes = knownRecipes.concat(RECIPE_SEARCH_POOL);
  }

  var byKey = Object.create(null);
  var allRecipes = [];
  for (var index = 0; index < knownRecipes.length; index = index + 1) {
    var recipe = knownRecipes[index];
    if (!canRecommendRecipe(recipe)) {
      continue;
    }
    var key = recipe.id || recipe.guideKey;
    if (!key) {
      continue;
    }
    byKey[key] = recipe;
    allRecipes.push({
      id: key,
      recipe: recipe
    });
  }
  return { byKey: byKey, items: allRecipes };
}

/*
 * 计算单道候选菜谱与用户菜名、材料的相似度分值（优先完整文字步骤与主料命中）
 * 参数 recipe 为候选菜谱，searchName 为规范化菜名，materialsList 为材料数组，searchTechnique 为技法
 * 返回整数评分，无匹配时返回 0
 */
function scoreCandidateRecipeMatch(recipe, searchName, materialsList, searchTechnique) {
  var mainIngredients = [];
  var nameMatch = false;
  if (searchName.length >= RECIPE_SIMILARITY.minNameChars && recipe.name.indexOf(searchName) >= 0) {
    nameMatch = true;
  }
  for (var ingredientIndex = 0; ingredientIndex < recipe.ingredients.length; ingredientIndex = ingredientIndex + 1) {
    var ingredient = recipe.ingredients[ingredientIndex];
    if (!ingredient.isMain) {
      continue;
    }
    mainIngredients.push(ingredient);
    var ingredientName = normalizeSearchIngredientName(ingredient.name);
    ingredientName = ingredientName.replace(/^(鲜|嫩|长|熟|大|小)/, "");
    if (ingredientName.length >= RECIPE_SIMILARITY.minNameChars && searchName.indexOf(ingredientName) >= 0) {
      nameMatch = true;
    }
  }
  var materialHits = countMatchedMaterials(materialsList, mainIngredients);
  if (!nameMatch && materialHits === 0) {
    return 0;
  }
  /* 用户填写菜名时，先检查候选菜名与输入的相关性 */
  if (searchName.length > 0 && !nameMatch && materialHits < RECIPE_SIMILARITY.minMainMatches) {
    return 0;
  }
  var score = materialHits * RECIPE_SIMILARITY.ingredientPoints;
  if (nameMatch) {
    score = score + RECIPE_SIMILARITY.namePoints;
  }
  var candidateTechnique = detectCookingTechnique(recipe.name, []);
  if (searchName && searchTechnique === candidateTechnique) {
    score = score + RECIPE_SIMILARITY.techniquePoints;
  }
  if (Array.isArray(recipe.steps) && recipe.steps.length > 0) {
    score = score + RECIPE_SIMILARITY.stepsPoints;
  }
  return score;
}

/*
 * 按相关性排序比较函数，降序排列候选项
 * 参数 leftItem 和 rightItem 为带 score 的包装对象
 * 返回排序比较值
 */
function compareScoredCandidates(leftItem, rightItem) {
  return rightItem.score - leftItem.score;
}

/*
 * 按匹配分挑选候选，截取前几项食材和步骤标题，避免发送整份菜谱
 * 参数 cleanName 为菜名，materialsList 为材料数组，catalog 为全库目录
 * 返回轻量候选摘要数组
 */
function selectTopOnlineCandidates(cleanName, materialsList, catalog) {
  var searchName = normalizeSearchIngredientName(cleanName);
  var searchTechnique = detectCookingTechnique(cleanName, []);
  var scored = [];
  for (var idx = 0; idx < catalog.items.length; idx = idx + 1) {
    var entry = catalog.items[idx];
    var score = scoreCandidateRecipeMatch(entry.recipe, searchName, materialsList, searchTechnique);
    if (score > 0) {
      scored.push({
        id: entry.id,
        recipe: entry.recipe,
        score: score
      });
    }
  }
  scored.sort(compareScoredCandidates);

  var limits = SEARCH_RULES.editor;
  var result = [];
  var limit = Math.min(scored.length, limits.candidates);
  for (var pickIdx = 0; pickIdx < limit; pickIdx = pickIdx + 1) {
    var picked = scored[pickIdx].recipe;
    var ingredientNames = [];
    for (var food of picked.ingredients) {
      if (ingredientNames.length >= limits.ingredients) {
        break;
      }
      ingredientNames.push(food.name);
    }
    var stepTitles = [];
    for (var step of picked.steps) {
      if (stepTitles.length >= limits.steps) {
        break;
      }
      stepTitles.push(step.title);
    }
    result.push({
      id: scored[pickIdx].id,
      name: picked.name,
      ingredients: ingredientNames,
      steps: stepTitles
    });
  }
  return result;
}

/*
 * 用菜名和食材在全库找一份值得参考的相似菜谱
 * 相似度按主料和菜名计算
 */
function findSimilarCatalogRecipe(cleanName, materialsList) {
  var catalog = buildRecipeSearchCatalog();
  var searchName = normalizeSearchIngredientName(cleanName);
  var searchTechnique = detectCookingTechnique(cleanName, []);
  var bestRecipe = null;
  var bestScore = 0;
  for (var index = 0; index < catalog.items.length; index = index + 1) {
    var recipe = catalog.items[index].recipe;
    var score = scoreCandidateRecipeMatch(recipe, searchName, materialsList, searchTechnique);
    if (score > bestScore) {
      bestRecipe = recipe;
      bestScore = score;
    }
  }
  return bestRecipe;
}

/*
 * 缺少相似菜谱时，为用户准备食材行和步骤标题
 * 参数 cleanName 为菜名，materialsList 为材料数组
 * 返回可直接回填到编辑器的草稿对象
 */
function synthesizeFallbackRecipeDraft(cleanName, materialsList) {
  var finalName = cleanName;
  if (finalName.length === 0 && materialsList.length > 0) {
    finalName = "家常" + materialsList.slice(0, EDITOR_DEFAULTS.mainIngredientCount).join("配");
  }
  if (finalName.length === 0) {
    finalName = "自制私房菜";
  }

  // 没有匹配来源时只整理用户给出的材料，克数和计时留给用户填写
  var builtIngredients = [];
  for (var index = 0; index < materialsList.length; index = index + 1) {
    var material = materialsList[index];
    builtIngredients.push({
      id: resolveIngredientIdByName(material, index + 1),
      name: material,
      grams: null,
      isMain: index < EDITOR_DEFAULTS.mainIngredientCount
    });
  }
  if (!builtIngredients.length) {
    builtIngredients.push({ name: "", grams: null, isMain: true });
  }
  var technique = detectCookingTechnique(finalName, materialsList);
  var flavorTags = ["家常", "私房"];
  var steps = [
    { title: "准备食材", action: "", timerSeconds: 0 },
    { title: DRAFT_TECHNIQUES[technique], action: "", timerSeconds: 0 },
    { title: "调味与装盘", action: "", timerSeconds: 0 }
  ];

  var builtCoverUrl = selectCoverImageForDraft(finalName, flavorTags.join(" "), builtIngredients);
  return {
    name: finalName,
    image: builtCoverUrl,
    cookMinutes: null,
    difficulty: 1,
    difficultyLabel: "新手",
    flavorTags: flavorTags,
    tasteVector: inferTasteVectorFromTags(flavorTags),
    ingredients: builtIngredients,
    steps: steps
  };
}

/*
 * 在本地按菜名、别名或主料查找菜谱，找不到时提供可填写的步骤标题
 * 参数 customName 为自定义菜名，customMaterialsText 为材料文本，existingRecipes 为当前菜谱列表
 * 返回包含来源标识、识别名与标准菜谱草稿的结果对象
 */
function resolveRecipeWithAiPipeline(customName, customMaterialsText, existingRecipes) {
  var cleanName = String(customName || "").trim();
  var materialsList = splitCustomMaterialsText(customMaterialsText);

  if (cleanName.length === 0 && materialsList.length === 0) {
    return {
      ok: false,
      matchSource: "",
      sourceLabel: "",
      recognizedName: "",
      message: "请填写菜名或食材",
      recipeDraft: null
    };
  }

  var searchHit = searchCatalogOrKnowledgeBase(cleanName, existingRecipes);
  if (searchHit) {
    return buildRecipeSearchResult(searchHit.recipe, cleanName, materialsList, "catalog_search", searchHit.sourceLabel);
  }

  var similarRecipe = findSimilarCatalogRecipe(cleanName, materialsList);
  if (similarRecipe) {
    return buildRecipeSearchResult(similarRecipe, cleanName, materialsList, "catalog_search", "相似食材");
  }

  var fallbackDraft = synthesizeFallbackRecipeDraft(cleanName, materialsList);
  return {
    ok: true,
    matchSource: "ai_fallback_synthesis",
    sourceLabel: "做法草稿",
    recognizedName: fallbackDraft.name,
    message: "请补上做法和调味时机",
    recipeDraft: fallbackDraft
  };
}

/*
 * 将选中的菜谱复制成可编辑草稿，保留自定义菜名、视频号和补充食材
 * 返回匹配名称、来源提示和带素材编号的草稿
 */
function buildRecipeSearchResult(recipe, cleanName, materialsList, matchSource, sourceLabel) {
  var draft = clonePlainData(recipe);
  var additions = [];
  draft.guideKey = resolveRecipeGuideKey(recipe);
  if (recipe.videoId) {
    draft.videoId = recipe.videoId;
  }
  if (cleanName) {
    draft.name = cleanName;
  }

  for (var index = 0; index < materialsList.length; index = index + 1) {
    var material = materialsList[index];
    if (countMatchedMaterials([material], draft.ingredients) > 0) {
      continue;
    }
    additions.push(material);
    draft.ingredients.push({
      id: resolveIngredientIdByName(material, draft.ingredients.length + 1),
      name: material,
      grams: null,
      isMain: false
    });
  }
  var message = recipe.reviewReason || "参考「" + recipe.name + "」的做法";
  if (additions.length) {
    message = message + "，请补上" + additions.join("、") + "的用量和加入步骤";
  }
  return {
    ok: true,
    matchSource: matchSource,
    sourceLabel: sourceLabel,
    recognizedName: recipe.name,
    message: message,
    recipeDraft: draft
  };
}

/*
 * 请求服务端用模型挑选参考菜谱，失败、无候选或超时后交回本地全库匹配结果
 * 参数 onResult 接收最终结果，供界面展示并让用户决定是否填入
 */
function requestSimilarRecipe(customName, customMaterialsText, existingRecipes, onResult) {
  var cleanName = customName.trim();
  var materialsList = splitCustomMaterialsText(customMaterialsText);
  var hasSearchInput = cleanName.length > 0 || materialsList.length > 0;
  if (!hasSearchInput || !hasOnlineSearch()) {
    useLocalResult();
    return;
  }

  var catalog = buildRecipeSearchCatalog();
  var onlineCandidates = selectTopOnlineCandidates(cleanName, materialsList, catalog);

  /* 在线服务不可用时交回本地结果，用户仍可继续编辑菜谱 */
  function useLocalResult() {
    var localResult = resolveRecipeWithAiPipeline(cleanName, customMaterialsText, existingRecipes);
    onResult(localResult);
  }

  if (onlineCandidates.length === 0) {
    useLocalResult();
    return;
  }

  /* 只接受事先提供的菜谱编号，教程链接一律从本地素材表读取 */
  function handleRecipeResponse(response) {
    if (!response) {
      useLocalResult();
      return;
    }
    var candidateKey = response.candidate_id;
    if (typeof candidateKey !== "string") {
      useLocalResult();
      return;
    }
    var recipe = catalog.byKey[candidateKey];
    if (!recipe) {
      useLocalResult();
      return;
    }
    var result = buildRecipeSearchResult(recipe, cleanName, materialsList, "model_ranked", "AI 推荐");
    onResult(result);
  }

  var requestBody = {
    custom_name: cleanName,
    custom_materials: materialsList,
    candidates: onlineCandidates
  };
  requestApiJson("POST", REQUEST_RULES.search, requestBody, handleRecipeResponse);
}
