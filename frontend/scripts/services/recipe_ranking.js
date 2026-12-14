/* 各项分数只用于菜谱排序，首页显示的口味百分比仍单独计算 */
var RANKING = {
  // 按整道菜的估价打分。达到参考价时，从满分扣除 priceSlope 分。缺价时单独给分
  priceReferenceYuan: 32,
  unknownPrice: 70,
  minPriceScore: 35,
  priceSlope: 55,
  // 菜价每下降一个百分点，价格分能补回多少分
  discountWeight: 0.9,

  // 这些加减分直接作用于总分。库存只按能用上的主料比例加分
  // 只从靠前的完整做法中标记，不给同一类菜反复贴上推荐
  badgeLimit: 12,
  badgeRange: 60,
  minimumTaste: 78,
  stockBonus: 20,
  recentPenalty: 9,
  completeBonus: 10,
  photoBonus: 4,
  budgetPenalty: 8,

  // 三个权重加起来为 1，改动时要一起检查。口味不限时只用后两项
  tasteWeight: 0.48,
  priceWeight: 0.34,
  skillWeight: 0.18,

  // 饮食目标的基础分值。资料不全时，主料和做法给的分数更少
  goalWeight: 18,
  fallbackBonus: 7,
  // 清淡程度只在控糖清淡目标下参与加减分
  lightWeight: 6,

  // 以下是排序时的比较尺度，依次为每人份蛋白质克数、千卡和甜味配料克数
  proteinScale: 30,
  energyScale: 500,
  sugarScale: 10,

  // 每行从左到右对应菜谱难度 1、2、3。没有难度标记的菜使用同一个分数
  unknownDifficulty: 65,
  skillScores: {
    beginner: [100, 58, 24],
    intermediate: [94, 100, 68],
    expert: [92, 96, 100]
  }
};

// 设置页保存目标编号。新增目标时，在这里登记对应的打分函数
var DIET_SCORES = {
  balanced: scoreVariety,
  fat_loss: scoreEnergy,
  muscle_gain: scoreProtein,
  low_sugar: scoreAddedSugar,
  budget_first: scoreBudget
};

/* 将不同单位的比较值限制在 0 到 1 之间 */
function rankFraction(value, scale) {
  if (!Number.isFinite(value) || !Number.isFinite(scale) || scale <= 0) {
    return 0;
  }
  return Math.min(1, Math.max(0, value / scale));
}

/* 均衡家常看主料搭配，不把油盐和其他调味品算成一类主料 */
function scoreVariety(dish) {
  var groups = new Set();
  for (var item of dish.ingredients) {
    if (!item.isMain || !item.name || STAPLE_IDS.includes(item.id)) {
      continue;
    }
    if (/菇|木耳|菌/.test(item.name)) {
      groups.add("蔬菜菌菇");
    } else if (/肉|鸡|蛋|豆腐|豆干|虾|鱼|牛|鸭|奶|排骨|腐竹/.test(item.name)) {
      groups.add("蛋肉豆奶");
    } else if (/米饭|糙米|大米|面条|粉条|馒头|燕麦|土豆|玉米|红薯/.test(item.name)) {
      groups.add("谷薯");
    } else if (/菜|瓜|菇|笋|茄|萝卜|葱|青椒|西蓝花|木耳|莲藕|芹|番茄|豆角/.test(item.name)) {
      groups.add("蔬菜菌菇");
    }
  }
  if (groups.size >= 2) {
    return { points: RANKING.goalWeight / 2, reason: "主料搭配多样" };
  }
  return null;
}

/* 原方缺少可信份量时，只根据明确的主料给小幅加分 */
function scoreMainFood(dish) {
  for (var item of dish.ingredients) {
    if (item.isMain && /鸡胸|瘦肉|里脊|牛肉|虾仁|鸡蛋|鱼肉|鲈鱼|豆腐|豆干|黄豆|腐竹/.test(item.name)) {
      return { points: RANKING.fallbackBonus, reason: "主料有" + item.name };
    }
  }
  return null;
}

/* 做法明确且没有油炸步骤时，把蒸煮作为控卡目标的辅助依据 */
function scoreCookingMethod(dish) {
  var method = dish.name.match(/清蒸|蒸蛋|蒸水蛋|白灼|清炖|凉拌/);
  if (!method) {
    return null;
  }
  for (var step of dish.steps) {
    if (/炸|油煎/.test(step.action)) {
      return null;
    }
  }
  return { points: RANKING.fallbackBonus, reason: method[0] + "做法" };
}

/* 只在主料用量可估算时比较人均热量，不把缺数据当成零热量 */
function scoreEnergy(dish, servings) {
  var nutrition = calculateRecipeNutrition(dish, servings);
  if (!nutrition.hasReliableData || !Number.isFinite(nutrition.perServingKcal)) {
    return scoreCookingMethod(dish);
  }
  var kcal = nutrition.perServingKcal;
  var fraction = rankFraction(kcal, RANKING.energyScale);
  return { points: RANKING.goalWeight * (1 - 2 * fraction), reason: "每人约 " + kcal + " 千卡" };
}

/* 比较每人分到的蛋白质，调整份数不会让同一配方得到额外加分 */
function scoreProtein(dish, servings) {
  var nutrition = calculateRecipeNutrition(dish, servings);
  if (!nutrition.hasReliableData || !Number.isFinite(nutrition.proteinGrams)) {
    return scoreMainFood(dish);
  }
  var grams = nutrition.proteinGrams / servings;
  var fraction = rankFraction(grams, RANKING.proteinScale);
  return { points: RANKING.goalWeight * fraction, reason: "每人约 " + grams.toFixed(1) + " 克蛋白质" };
}

/* 控糖目标只降低明确加糖或含甜味配料的菜的优先级，不推断血糖反应 */
function scoreAddedSugar(dish) {
  var grams = 0;
  var base = dish.baseServings;
  if (!Number.isFinite(base) || base <= 0) {
    base = BASE_SERVINGS_DEFAULT;
  }
  for (var item of dish.ingredients) {
    if (/无糖|代糖|糖醇/.test(item.name)) {
      continue;
    }
    if (/糖|蜂蜜|糖浆|炼乳|可乐|果酱|甜面酱/.test(item.name)) {
      if (!Number.isFinite(item.grams) || item.grams <= 0) {
        return { points: -RANKING.goalWeight, reason: "" };
      }
      grams = grams + item.grams / base;
    }
  }
  var fraction = rankFraction(grams, RANKING.sugarScale);
  var score = -RANKING.goalWeight * fraction;
  if (dish.tasteVector && Number.isFinite(dish.tasteVector.light)) {
    var lightness = rankFraction(dish.tasteVector.light, 100);
    score = score + RANKING.lightWeight * (2 * lightness - 1);
  }
  return { points: score, reason: "" };
}

/* 省钱优先按整道菜相对当前预算的花费排序 */
function scoreBudget(dish, servings, cost, budget) {
  if (!cost.hasPriceEstimate || !Number.isFinite(cost.estimatedYuan)) {
    return null;
  }
  var fraction = rankFraction(cost.estimatedYuan, budget);
  var reason = "这道菜约 " + cost.estimatedYuan + " 元";
  return { points: RANKING.goalWeight * (1 - 2 * fraction), reason: reason };
}

/* 价格未知给中性分，降价加分后也不超过满分 */
function priceScore(cost) {
  if (!cost.hasPriceEstimate || !Number.isFinite(cost.estimatedYuan)) {
    return RANKING.unknownPrice;
  }
  var score = 100 - cost.estimatedYuan / RANKING.priceReferenceYuan * RANKING.priceSlope;
  if (Number.isFinite(cost.averageDeltaPercent) && cost.averageDeltaPercent < 0) {
    score = score + Math.abs(cost.averageDeltaPercent) * RANKING.discountWeight;
  }
  return Math.min(100, Math.max(RANKING.minPriceScore, score));
}

/* 熟练度只改变优先级，任何用户仍可搜索和跟做进阶菜 */
function skillScore(difficulty, level) {
  var scores = RANKING.skillScores[level];
  if (!Array.isArray(scores)) {
    scores = RANKING.skillScores.intermediate;
  }
  if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > scores.length) {
    return RANKING.unknownDifficulty;
  }
  return scores[difficulty - 1];
}

/* 用户没有限定口味时只在价格和熟练度之间分配基础分 */
function baseRank(cost, difficulty, skill, taste) {
  var price = priceScore(cost) * RANKING.priceWeight;
  var ability = skillScore(difficulty, skill) * RANKING.skillWeight;
  if (!Number.isFinite(taste)) {
    return (price + ability) / (RANKING.priceWeight + RANKING.skillWeight);
  }
  return price + ability + taste * RANKING.tasteWeight;
}

/* 照片和完整步骤能帮助新手跟做，同样合口味时优先展示信息齐全的菜 */
function recipeDetailScore(dish, cookable) {
  var score = 0;
  var photo = dish.image || PHOTO_CREDITS[dish.name];
  if (photo && !String(photo).includes("images/covers/")) {
    score = RANKING.photoBonus;
  }
  if (!dish.steps || !dish.steps.length) {
    return score - RANKING.completeBonus;
  }
  if (cookable && dish.cookMinutes && (dish.baseServings || !dish.sourceType)) {
    score = score + RANKING.completeBonus;
  }
  return score;
}

/* 只标记符合当前设置的菜，同一种做法和主料优先展示排名最高的一道 */
function markRecommendations(ranked, preferences) {
  var budget = validDailyBudget(preferences.budget);
  var techniques = new Set();
  var foods = new Set();
  var checked = 0;
  for (var entry of ranked) {
    var dish = entry.recipe;
    if (foods.size >= RANKING.badgeLimit || checked >= RANKING.badgeRange) {
      break;
    }
    if (entry.tooLate || !canRecommendRecipe(dish) || preferences.recent.includes(dish.id)) {
      continue;
    }
    checked = checked + 1;
    if (entry.tasteMatch !== null && entry.tasteMatch < RANKING.minimumTaste) {
      continue;
    }
    if (entry.hasPriceEstimate && entry.estimatedYuan > budget) {
      continue;
    }
    if (preferences.skill === "beginner" && dish.difficulty === 3) {
      continue;
    }
    var technique = mainTechnique(dish);
    var food = mainFoodKey(dish);
    if (foods.has(food) || (technique && techniques.has(technique) && !entry.interestPoints)) {
      continue;
    }
    if (!entry.kitchenReason && !entry.interestPoints && !entry.goalReason && !entry.stockMatch.found && entry.tasteMatch === null) {
      continue;
    }
    foods.add(food);
    techniques.add(technique);
    entry.recommended = true;
  }
}

/* 推荐列表和七天菜单按同一套克重覆盖比例给库存加分 */
function stockPoints(match) {
  return RANKING.stockBonus * rankFraction(match.coverage, match.total);
}

/* 稳定排序让同分的菜保留原始次序 */
function compareRankedRecipes(left, right) {
  return right.totalScore - left.totalScore;
}

/*
 * 给当前厨房的菜谱排顺序，返回带分数、估价和推荐理由的新列表
 * profile 保存口味和忌口，preferences 提供人数、预算、厨艺、目标、库存和近期记录
 * 忌口直接排除，其他偏好只影响顺序，这样用户仍能找到想学的难菜
 */
function rankRecipesForUser(recipes, profile, prices, filter, preferences) {
  var options = preferences || {};
  var servings = validServingCount(options.servings);
  var budget = validDailyBudget(options.budget);
  var stock = options.stock || {};
  var recent = options.recent || [];
  var hasStock = Object.keys(stock).length > 0;
  var rules = buildTasteRules(profile);
  var interests = collectInterests(profile, recipes, options.history || []);
  var evaluate = DIET_SCORES.balanced;
  if (Object.prototype.hasOwnProperty.call(DIET_SCORES, options.goal)) {
    evaluate = DIET_SCORES[options.goal];
  }
  var result = [];
  for (var dish of recipes) {
    if (hasAvoidedIngredient(dish, profile.avoidIngredientIds) || !matchesMarketIngredientFilter(dish, filter)) {
      continue;
    }
    // 口味匹配率单独保留，库存、厨艺等加分只影响顺序
    var taste = scoreTasteRules(rules, dish.tasteVector);
    var cost = estimateRecipeCost(dish, prices, servings);
    var score = baseRank(cost, dish.difficulty, options.skill, taste);
    var reason = "";
    var match = { found: 0, total: 0, enough: 0, coverage: 0 };
    if (hasStock) {
      match = stockMatch(dish, stock, servings);
      score = score + stockPoints(match);
    }
    if (followsInterests(profile) && recent.includes(dish.id)) {
      score = score - RANKING.recentPenalty;
    }
    if (cost.hasPriceEstimate && cost.estimatedYuan > budget) {
      score = score - RANKING.budgetPenalty;
    }
    var cookable = canRecommendRecipe(dish);
    score = score + recipeDetailScore(dish, cookable);
    // 待补做法还要供全库搜索使用，只有可以跟做的菜才按饮食目标加减分
    var interestPoints = 0;
    if (cookable) {
      interestPoints = interestBonus(dish, interests);
      score = score + interestPoints;
      var goal = evaluate(dish, servings, cost, budget);
      if (goal) {
        score = score + goal.points;
        reason = goal.reason;
      }
    }
    result.push({
      recipe: dish, totalScore: Math.round(score), goalReason: reason, tasteMatch: taste,
      stockPoints: stockPoints(match), interestPoints: interestPoints,
      estimatedYuan: cost.estimatedYuan, hasPriceEstimate: cost.hasPriceEstimate,
      averageDeltaPercent: cost.averageDeltaPercent, stockMatch: match
    });
  }
  result.sort(compareRankedRecipes);
  return result;
}
