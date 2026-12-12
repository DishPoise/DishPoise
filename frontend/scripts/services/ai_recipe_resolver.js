/* AI 自定义识菜、双层全库搜谱与无命中兜底生成服务 */
/* 在线模型从精选相关候选中挑选参考，离线时直接检索近三千道现代菜谱 */

var AI_RESOLVER_CONFIG = {
  maxInputLength: 160,
  maxOnlineCandidates: 25
};

var BUILTIN_RECIPE_ALIASES = [
  { recipeId: "tomato_egg", aliases: ["西红柿炒蛋", "番茄鸡蛋", "西红柿炒鸡蛋", "番茄蛋"] },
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
 * 根据菜名和材料关键词识别最适合的烹调技法，用于搜索不到时的兜底步骤生成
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

/*
 * 在现有菜谱库中按菜名与别名检索是否已存在该菜
 * 参数 cleanName 为菜名，existingRecipes 为当前菜谱列表
 * 返回匹配的菜谱对象或 null
 */
function matchExistingRecipeByNameOrAlias(cleanName, existingRecipes) {
  if (cleanName.length === 0) {
    return null;
  }
  var idx = 0;
  for (idx = 0; idx < existingRecipes.length; idx = idx + 1) {
    var rec = existingRecipes[idx];
    if (cleanName === rec.name) {
      return rec;
    }
  }
  for (idx = 0; idx < BUILTIN_RECIPE_ALIASES.length; idx = idx + 1) {
    var group = BUILTIN_RECIPE_ALIASES[idx];
    var aliasIdx = 0;
    for (aliasIdx = 0; aliasIdx < group.aliases.length; aliasIdx = aliasIdx + 1) {
      if (cleanName.indexOf(group.aliases[aliasIdx]) >= 0) {
        var aliasMatch = findRecipeInList(existingRecipes, group.recipeId);
        if (aliasMatch) {
          return aliasMatch;
        }
      }
    }
  }
  return null;
}

/*
 * 在指定菜谱列表中按精确同名或包含关系查找菜谱，优先匹配有完整步骤的菜
 * 参数 list 为目标菜谱数组，cleanName 为查询菜名，sourceLabel 为来源说明
 * 返回命中对象或 null
 */
function searchLibraryListByName(list, cleanName, sourceLabel) {
  if (!Array.isArray(list) || cleanName.length === 0) {
    return null;
  }
  var idx = 0;
  for (idx = 0; idx < list.length; idx = idx + 1) {
    if (list[idx].name === cleanName) {
      return {
        sourceLabel: sourceLabel,
        recipe: list[idx]
      };
    }
  }
  var partialFallback = null;
  for (idx = 0; idx < list.length; idx = idx + 1) {
    var item = list[idx];
    if (item.name.indexOf(cleanName) >= 0 || (item.name.length >= 2 && cleanName.indexOf(item.name) >= 0)) {
      if (Array.isArray(item.steps) && item.steps.length > 0) {
        return {
          sourceLabel: sourceLabel,
          recipe: item
        };
      }
      if (!partialFallback) {
        partialFallback = {
          sourceLabel: sourceLabel,
          recipe: item
        };
      }
    }
  }
  return partialFallback;
}

/*
 * 在现有菜谱、AI 扩展库、第一层精选库和第二层海量检索池中按菜名或别名查找
 * 参数 cleanName 为菜名，existingRecipes 为现有菜谱列表
 * 返回命中结果对象或 null
 */
function searchCatalogOrKnowledgeBase(cleanName, existingRecipes) {
  var existingMatch = matchExistingRecipeByNameOrAlias(cleanName, existingRecipes);
  if (existingMatch) {
    return {
      sourceLabel: "本地菜谱匹配",
      recipe: existingMatch
    };
  }

  var idx = 0;
  if (cleanName.length > 0) {
    for (idx = 0; idx < AI_EXTENDED_RECIPE_KB.length; idx = idx + 1) {
      var kbItem = AI_EXTENDED_RECIPE_KB[idx];
      if (cleanName.indexOf(kbItem.name) >= 0) {
        return {
          sourceLabel: "本地菜谱匹配",
          recipe: kbItem
        };
      }
      var aIdx = 0;
      for (aIdx = 0; aIdx < kbItem.aliases.length; aIdx = aIdx + 1) {
        if (cleanName.indexOf(kbItem.aliases[aIdx]) >= 0) {
          return {
            sourceLabel: "按别名本地匹配",
            recipe: kbItem
          };
        }
      }
    }

    if (typeof RECIPE_CURATED_LIBRARY !== "undefined") {
      var tier1Hit = searchLibraryListByName(RECIPE_CURATED_LIBRARY, cleanName, "精选开源菜谱匹配");
      if (tier1Hit) {
        return tier1Hit;
      }
    }
    if (typeof RECIPE_SEARCH_POOL !== "undefined") {
      var tier2Hit = searchLibraryListByName(RECIPE_SEARCH_POOL, cleanName, "扩展菜谱库匹配");
      if (tier2Hit) {
        return tier2Hit;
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
 * 返回整数评分，未沾边返回 0
 */
function scoreCandidateRecipeMatch(recipe, searchName, materialsList, searchTechnique) {
  var mainIngredients = [];
  var nameMatch = false;
  if (searchName.length >= 2 && recipe.name.indexOf(searchName) >= 0) {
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
    if (ingredientName.length >= 2 && searchName.indexOf(ingredientName) >= 0) {
      nameMatch = true;
    }
  }
  var materialHits = countMatchedMaterials(materialsList, mainIngredients);
  if (!nameMatch && materialHits === 0) {
    return 0;
  }
  /* 当用户填有明确菜名时，禁止仅凭单条主料偶然重字就强行推荐无关菜谱 */
  if (searchName.length > 0 && !nameMatch && materialHits < 2) {
    return 0;
  }
  var score = materialHits * 4;
  if (nameMatch) {
    score = score + 4;
  }
  var candidateTechnique = detectCookingTechnique(recipe.name, []);
  if (searchName && searchTechnique === candidateTechnique) {
    score = score + 1;
  }
  if (Array.isArray(recipe.steps) && recipe.steps.length > 0) {
    score = score + 2;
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
 * 为服务端在线模型初筛出最相关的前 25 道候选菜谱摘要，控制请求体积在 16KB 以内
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

  var maxCount = AI_RESOLVER_CONFIG.maxOnlineCandidates;
  var result = [];
  var limit = scored.length;
  if (limit > maxCount) {
    limit = maxCount;
  }
  for (var pickIdx = 0; pickIdx < limit; pickIdx = pickIdx + 1) {
    var picked = scored[pickIdx].recipe;
    var ingNames = [];
    for (var iIdx = 0; iIdx < picked.ingredients.length; iIdx = iIdx + 1) {
      ingNames.push(picked.ingredients[iIdx].name);
    }
    var stTitles = [];
    for (var sIdx = 0; sIdx < picked.steps.length; sIdx = sIdx + 1) {
      stTitles.push(picked.steps[sIdx].title);
    }
    result.push({
      id: scored[pickIdx].id,
      name: picked.name,
      ingredients: ingNames.slice(0, 8),
      steps: stTitles.slice(0, 6)
    });
  }
  return result;
}

/*
 * 用菜名和食材在全库找一份值得参考的相似菜谱
 * 只按主料与菜名匹配，避免仅因为都放了油盐就推荐另一道菜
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
 * 当全库都搜不到时，按技法与用户材料受控生成一份结构化兜底菜谱草稿
 * 参数 cleanName 为菜名，materialsList 为材料数组
 * 返回可直接回填到编辑器的草稿对象
 */
function synthesizeFallbackRecipeDraft(cleanName, materialsList) {
  var finalName = cleanName;
  if (finalName.length === 0 && materialsList.length > 0) {
    finalName = "家常" + materialsList.slice(0, 2).join("配");
  }
  if (finalName.length === 0) {
    finalName = "自制私房菜";
  }

  var effectiveMaterials = materialsList.slice(0);
  if (effectiveMaterials.length === 0) {
    effectiveMaterials.push(finalName);
  }

  var builtIngredients = [];
  var idx = 0;
  for (idx = 0; idx < effectiveMaterials.length; idx = idx + 1) {
    var matName = effectiveMaterials[idx];
    var defaultGrams = 150;
    if (idx === 0) {
      defaultGrams = 250;
    } else if (idx >= 2) {
      defaultGrams = 30;
    }
    builtIngredients.push({
      id: resolveIngredientIdByName(matName, idx + 1),
      name: matName,
      grams: defaultGrams,
      isMain: idx < 2
    });
  }
  builtIngredients.push({ id: "cooking_oil", name: "食用油", grams: 15, isMain: false });
  builtIngredients.push({ id: "salt", name: "食盐", grams: 3, isMain: false });

  var mainText = effectiveMaterials.join("、");
  var technique = detectCookingTechnique(finalName, effectiveMaterials);
  var cookMinutes = 15;
  var flavorTags = ["家常", "私房"];
  var steps = [];

  if (technique === "steam") {
    cookMinutes = 18;
    flavorTags = ["清淡", "鲜嫩", "清蒸"];
    steps = [
      { title: "处理主料摆盘", heat: "常温备料", action: "将 " + mainText + " 洗净切配装入深盘，加少许盐底味。", timerSeconds: 0 },
      { title: "水开上锅清蒸", heat: "大火足汽", action: "蒸锅烧开后放盘，加盖持续旺火蒸制熟透。", timerSeconds: 480 },
      { title: "关火虚焖锁鲜", heat: "关火焖制", action: "利用锅内余温再焖片刻，出锅淋少许热油增香。", timerSeconds: 90 }
    ];
  } else if (technique === "stew") {
    cookMinutes = 35;
    flavorTags = ["咸鲜", "暖胃", "慢炖"];
    steps = [
      { title: "备料切配处理", heat: "常温备料", action: "把 " + mainText + " 切成均匀大小块状备用。", timerSeconds: 0 },
      { title: "煸香底料添水", heat: "中火煸香", action: "少量底油翻炒出香味后，倒入足量开水没过食材。", timerSeconds: 120 },
      { title: "小火慢炖入味", heat: "小火慢炖", action: "转小火加盖慢炖至食材软烂浓香，出锅前调盐。", timerSeconds: 1200 }
    ];
  } else if (technique === "bake") {
    cookMinutes = 25;
    flavorTags = ["焦香", "微甜", "烤焗"];
    steps = [
      { title: "食材铺盘调味", heat: "常温备料", action: "将 " + mainText + " 摆入耐烤容器，拌匀油盐与香料。", timerSeconds: 0 },
      { title: "预热烤焗上色", heat: "中火烤焗", action: "放入 190°C 烤箱或空气炸锅，烘烤至表面金黄微焦。", timerSeconds: 900 },
      { title: "余温出炉装盘", heat: "散热定型", action: "取出静置 2 分钟锁住内部水分即可享用。", timerSeconds: 0 }
    ];
  } else if (technique === "salad") {
    cookMinutes = 8;
    flavorTags = ["清淡", "爽口", "快手"];
    steps = [
      { title: "洗净切丝切片", heat: "常温备料", action: "将 " + mainText + " 洗净控干水，切适口大小。", timerSeconds: 0 },
      { title: "按需焯水过凉", heat: "沸水断生", action: "需要熟制的食材沸水快焯后立即捞出过凉水。", timerSeconds: 60 },
      { title: "淋汁拌匀装盘", heat: "凉拌出盘", action: "加入油盐调料拌匀静置入味即可。", timerSeconds: 0 }
    ];
  } else {
    cookMinutes = 12;
    flavorTags = ["家常", "下饭", "快手"];
    steps = [
      { title: "食材洗净改刀", heat: "常温备料", action: "将 " + mainText + " 清洗后切成均匀片、块或丝备用。", timerSeconds: 0 },
      { title: "热锅下主料翻炒", heat: "中大火", action: "热锅凉油先下较难熟的主料炒香断生。", timerSeconds: 90 },
      { title: "下配料调味收汁", heat: "大火快炒", action: "放入其余配料与食盐翻炒均匀，入味即立刻出锅。", timerSeconds: 60 }
    ];
  }

  var builtCoverUrl = selectCoverImageForDraft(finalName, flavorTags.join(" "), builtIngredients);
  return {
    name: finalName,
    image: builtCoverUrl,
    cookMinutes: cookMinutes,
    difficulty: 1,
    difficultyLabel: "新手",
    flavorTags: flavorTags,
    tasteVector: inferTasteVectorFromTags(flavorTags),
    ingredients: builtIngredients,
    steps: steps
  };
}

/*
 * 在本地按菜名、别名或主料查找菜谱，找不到时按烹调技法起草步骤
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
      message: "请至少输入一个自定义菜名或几样手头材料",
      recipeDraft: null
    };
  }

  var searchHit = searchCatalogOrKnowledgeBase(cleanName, existingRecipes);
  if (searchHit) {
    return buildRecipeSearchResult(searchHit.recipe, cleanName, materialsList, "catalog_search", searchHit.sourceLabel);
  }

  var similarRecipe = findSimilarCatalogRecipe(cleanName, materialsList);
  if (similarRecipe) {
    return buildRecipeSearchResult(similarRecipe, cleanName, materialsList, "catalog_search", "按主料本地匹配");
  }

  var fallbackDraft = synthesizeFallbackRecipeDraft(cleanName, materialsList);
  return {
    ok: true,
    matchSource: "ai_fallback_synthesis",
    sourceLabel: "未找到相似菜谱",
    recognizedName: fallbackDraft.name,
    message: "可按输入的菜名和食材填入一份做法草稿，请核对用量、火候和时间。",
    recipeDraft: fallbackDraft
  };
}

/*
 * 将选中的菜谱复制成可编辑草稿，保留自定义菜名、视频号和补充食材
 * 返回匹配名称、来源提示和带素材编号的草稿
 */
function buildRecipeSearchResult(recipe, cleanName, materialsList, matchSource, sourceLabel) {
  var draft = clonePlainData(recipe);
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
    draft.ingredients.push({
      id: resolveIngredientIdByName(material, draft.ingredients.length + 1),
      name: material,
      grams: 50,
      isMain: false
    });
  }
  return {
    ok: true,
    matchSource: matchSource,
    sourceLabel: sourceLabel,
    recognizedName: recipe.name,
    message: "参考「" + recipe.name + "」的做法，保存前可调整食材和步骤。",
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
  if (!hasSearchInput) {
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
    var result = buildRecipeSearchResult(recipe, cleanName, materialsList, "model_ranked", "AI 相似度匹配");
    onResult(result);
  }

  var requestBody = {
    custom_name: cleanName,
    custom_materials: materialsList,
    candidates: onlineCandidates
  };
  requestApiJson("POST", API_CONFIG.recipeSearchPath, requestBody, handleRecipeResponse);
}
