/* 一个账号一份独立缓存，访客继续使用原有四个存储键 */
var activeKitchen = null;

/* 将内置菜和私房菜分开，内置菜的本机改动不上传 */
function splitKitchenRecipes(cache, recipes) {
  cache.local.recipes = [];
  cache.builtins = [];
  for (var recipe of recipes) {
    if (recipe.isCustom) {
      cache.local.recipes.push(recipe);
    } else {
      cache.builtins.push(recipe);
    }
  }
}

/* 首次开启时只有用户选择合并才复制原有数据，过滤安装时自带的示例 */
function startKitchenCache(page, includeGuest) {
  var cache = { revision: 0, base: emptyKitchen(), local: emptyKitchen(), builtins: [], paused: false };
  if (!includeGuest) {
    cache.builtins = clonePlainData(RECIPES_DATA);
    return cache;
  }
  splitKitchenRecipes(cache, clonePlainData(page.recipes));
  if (readStoredJson(STORAGE_KEYS.savedIds)) {
    cache.local.saved = clonePlainData(page.savedRecipeIds);
  }
  cache.local.taste = clonePlainData(page.userTasteProfile);
  cache.local.taste.schemaVersion = TASTE_PROFILE_SCHEMA_VERSION;
  for (var record of page.cookHistory) {
    var example = false;
    for (var sample of DEFAULT_COOK_HISTORY_LIST) {
      if (sameKitchenValue(record, sample)) {
        example = true;
      }
    }
    if (!example) {
      cache.local.history.push(clonePlainData(record));
    }
  }
  return cache;
}

/* 同一账号的数据一次写入，空间不足时浏览器保留上次完整记录 */
function storeKitchen(session, cache) {
  if (!writeStoredJson(session.key, cache)) {
    return false;
  }
  session.cache = cache;
  return true;
}

/* 所有原有保存操作共用这个入口，未开启同步时仍写回本机 */
function saveKitchenPart(field, guestKey, value) {
  var session = activeKitchen;
  if (!session) {
    return writeStoredJson(guestKey, value);
  }
  var next = Object.assign({}, session.cache);
  next.local = Object.assign({}, session.cache.local);
  if (field === "recipes") {
    splitKitchenRecipes(next, clonePlainData(value));
  } else {
    next.local[field] = clonePlainData(value);
  }
  return commitLocalKitchen(session, next);
}

/* 保存评价时把下厨记录和口味变化放在同一份账号缓存里 */
function saveKitchenFeedback(taste, history) {
  taste.schemaVersion = TASTE_PROFILE_SCHEMA_VERSION;
  if (!activeKitchen) {
    // 访客使用两个存储键，第二次写入失败时恢复先前的口味
    var previous = loadUserTasteProfile();
    if (sameKitchenValue(previous, taste)) {
      return saveCookHistoryRecords(history);
    }
    if (!saveUserTasteProfile(taste)) {
      return false;
    }
    if (!saveCookHistoryRecords(history)) {
      saveUserTasteProfile(previous);
      return false;
    }
    return true;
  }
  var next = Object.assign({}, activeKitchen.cache);
  next.local = Object.assign({}, activeKitchen.cache.local);
  next.local.history = clonePlainData(history);
  next.local.taste = clonePlainData(taste);
  return commitLocalKitchen(activeKitchen, next);
}

/* 只有写入本机后才安排上传 */
function commitLocalKitchen(session, next) {
  if (!storeKitchen(session, next)) {
    session.failed();
    return false;
  }
  session.changed();
  return true;
}

/* 云端只发送文字配方和内置插图路径，用户上传的照片保留在本机 */
function kitchenForCloud(local) {
  var result = clonePlainData(local);
  for (var recipe of result.recipes) {
    if (!String(recipe.image || "").startsWith("assets/")) {
      delete recipe.image;
    }
  }
  return result;
}

/* 云端的菜谱更新后仍沿用本机照片 */
function restoreKitchenPhotos(merged, local, decision) {
  var result = clonePlainData(merged);
  var photos = indexPrivateRecipes(local.recipes);
  for (var recipe of result.recipes) {
    var original = photos.get(recipe.id);
    if (decision.photoSources && decision.photoSources.has(recipe.id)) {
      original = photos.get(decision.photoSources.get(recipe.id));
    }
    if (original && original.image && !String(original.image).startsWith("assets/")) {
      recipe.image = original.image;
    }
  }
  return result;
}

/* 收藏、忌口和口味组合都只存编号 */
function validKitchenIds(values) {
  if (!Array.isArray(values)) {
    return false;
  }
  for (var value of values) {
    if (!validKitchenText(value)) {
      return false;
    }
  }
  return true;
}

/* 读入旧备份时保留可选字段，缺少关键的食材或步骤时中止合并 */
function validPrivateRecipe(recipe) {
  if (!recipe || !recipe.isCustom || !validKitchenText(recipe.id) || !validKitchenText(recipe.name)) {
    return false;
  }
  if (!Array.isArray(recipe.ingredients) || !Array.isArray(recipe.steps)) {
    return false;
  }
  for (var item of recipe.ingredients) {
    if (!item || !validKitchenText(item.id) || !validKitchenText(item.name)) {
      return false;
    }
    if (item.grams != null && (!Number.isFinite(item.grams) || item.grams < 0)) {
      return false;
    }
  }
  for (var step of recipe.steps) {
    if (!step || typeof step.action !== "string") {
      return false;
    }
    if (step.timerSeconds != null && (!Number.isFinite(step.timerSeconds) || step.timerSeconds < 0)) {
      return false;
    }
  }
  return true;
}

/* 数据格式不合适时中止这一轮同步，保留原始缓存 */
function validKitchen(value) {
  if (!value || !validKitchenIds(value.saved) || !Array.isArray(value.history) || !Array.isArray(value.recipes)) {
    return false;
  }
  if (!value.taste || value.taste.schemaVersion !== TASTE_PROFILE_SCHEMA_VERSION || !value.taste.ranges) {
    return false;
  }
  if (!validKitchenIds(value.taste.avoidIngredientIds) || !validKitchenIds(value.taste.presetIds)) {
    return false;
  }
  for (var field of ["likedDishIds", "enjoyedCookingIds"]) {
    if (value.taste[field] !== undefined && !validKitchenIds(value.taste[field])) {
      return false;
    }
  }
  if (value.taste.learnFromMeals !== undefined && typeof value.taste.learnFromMeals !== "boolean") {
    return false;
  }
  var recipeIds = new Set();
  for (var recipe of value.recipes) {
    if (!validPrivateRecipe(recipe) || recipeIds.has(recipe.id)) {
      return false;
    }
    recipeIds.add(recipe.id);
  }
  if (!validExtraSections(value)) {
    return false;
  }
  for (var record of value.history) {
    if (!record || !validKitchenText(record.recipeId)) {
      return false;
    }
  }
  return true;
}
