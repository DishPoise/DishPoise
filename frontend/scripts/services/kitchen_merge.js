/* 合并时用上次成功同步的内容区分“没有添加”和“主动取消” */
var KITCHEN_SYNC = {
  // 浏览器下载备份后再等一会儿释放文件地址，时间单位为毫秒
  downloadDelay: 1000,
  // 后面接账号编号，让同一台手机的不同账号各用一份缓存
  key: "dishpoise.kitchen.v1.",
  // 每个账号的全部压缩资料共用 256 KiB，修改时要与数据库的限制保持一致
  maxBytes: 256 * 1024,
  // 两个间隔都以毫秒计。连续操作只传一次，频繁切回应用也不会反复联网
  delay: 2500,
  foregroundInterval: 120000,
  // 另一台设备抢先写入时，最多重新读取和合并多少轮
  attempts: 3
};

/* 生成独立编号，即使两部手机在同一毫秒保存也能区分 */
function newKitchenId() {
  var numbers = new Uint32Array(4);
  window.crypto.getRandomValues(numbers);
  return numbers.join("-");
}

/* 云端 JSON 字段顺序可能改变，逐项比较实际内容 */
function sameKitchenValue(left, right) {
  if (left === right) {
    return true;
  }
  if (!left || !right || typeof left !== "object" || typeof right !== "object") {
    return false;
  }
  if (Array.isArray(left) !== Array.isArray(right)) {
    return false;
  }
  var keys = Object.keys(left);
  if (keys.length !== Object.keys(right).length) {
    return false;
  }
  for (var key of keys) {
    if (!sameKitchenValue(left[key], right[key])) {
      return false;
    }
  }
  return true;
}

/* 空厨房没有演示记录，口味沿用新用户的起始设置 */
function emptyKitchen() {
  var taste = clonePlainData(DEFAULT_USER_TASTE_PROFILE);
  taste.schemaVersion = TASTE_PROFILE_SCHEMA_VERSION;
  return { saved: [], recipes: [], taste: taste, history: [] };
}

/* 收藏与忌口允许多选，保留新增项并同步明确取消的项目 */
function mergeKitchenIds(base, local, remote) {
  if (sameKitchenValue(local, base)) {
    return remote.slice();
  }
  var before = new Set(base);
  var here = new Set(local);
  var there = new Set(remote);
  var result = [];
  var ids = new Set(remote.concat(local));
  for (var id of ids) {
    if (!before.has(id) || (here.has(id) && there.has(id))) {
      result.push(id);
    }
  }
  return result;
}

/* 两台设备改了同一个字段时，先保留本机内容，等用户选择 */
function mergeKitchenField(base, local, remote, decision) {
  if (sameKitchenValue(local, base)) {
    return remote;
  }
  if (sameKitchenValue(remote, base) || sameKitchenValue(local, remote)) {
    return local;
  }
  if (decision.choice === "remote") {
    return remote;
  }
  if (decision.choice !== "local") {
    decision.needsChoice = true;
  }
  return local;
}

/* 同一行的区间作为整体合并，避免产生左右端点颠倒的滑条 */
function mergeKitchenTaste(base, local, remote, decision) {
  var taste = emptyKitchen().taste;
  for (var key of Object.keys(taste)) {
    if (key === "likedDishIds" || key === "enjoyedCookingIds") {
      // 分别合并两种偏好，旧备份没有标记时按空列表处理
      taste[key] = mergeKitchenIds(base[key] || [], local[key] || [], remote[key] || []);
    } else if (key === "personalized" || key === "learnFromMeals") {
      // 早期备份中缺少开关时按默认开启处理
      taste[key] = mergeKitchenField(
        base[key] !== false, local[key] !== false, remote[key] !== false, decision
      );
    } else if (key !== "ranges" && key !== "avoidIngredientIds") {
      taste[key] = mergeKitchenField(base[key], local[key], remote[key], decision);
    }
  }
  for (var group of TASTE_LEVEL_GROUPS) {
    var name = group.key;
    var range = mergeKitchenField(base.ranges[name], local.ranges[name], remote.ranges[name], decision);
    if (range) {
      taste.ranges[name] = range;
    }
  }
  taste.avoidIngredientIds = mergeKitchenIds(base.avoidIngredientIds, local.avoidIngredientIds, remote.avoidIngredientIds);
  normalizeTasteChoices(taste);
  return taste;
}

/* 同一份旧记录可能有多条相同评价，按出现次数区分 */
function indexKitchenHistory(records) {
  var result = new Map();
  var counts = new Map();
  for (var record of records) {
    var key = record.recordId;
    if (!key) {
      var fields = [record.recipeId, record.recipeName, record.dateText, record.stars, record.feedbackLabel];
      var fingerprint = JSON.stringify(fields);
      var count = counts.get(fingerprint) || 0;
      counts.set(fingerprint, count + 1);
      key = fingerprint + count;
    }
    result.set(key, record);
  }
  return result;
}

/* 优先展示新版本带时间的记录，旧记录维持原来的相对次序 */
function compareCookingDates(first, second) {
  return (second.cookedAt || 0) - (first.cookedAt || 0);
}

/* 旧记录补上编号后，原来没动过的心得仍应视为未修改 */
function sameRecordVersion(original, record) {
  if (!original || !record) {
    return original === record;
  }
  if (!original.recordId && record.recordId) {
    var tagged = Object.assign({}, original, { recordId: record.recordId });
    return sameKitchenValue(tagged, record);
  }
  return sameKitchenValue(original, record);
}

/* 一端删除而另一端没有改动时执行删除，同时编辑过的心得则保留 */
function mergeCookingRecord(original, local, remote) {
  if (sameRecordVersion(original, local)) {
    return remote;
  }
  if (sameRecordVersion(original, remote) || sameKitchenValue(local, remote)) {
    return local;
  }
  if (!local || !remote) {
    return local || remote;
  }

  // 评价和心得独立合并，避免一端改星级、另一端写心得时互相覆盖
  var combined = clonePlainData(remote);
  if ((local.reviewedAt || 0) > (remote.reviewedAt || 0)) {
    combined = clonePlainData(local);
  }
  var before = "";
  if (original) {
    before = original.reflection || "";
  }
  var left = local.reflection || "";
  var right = remote.reflection || "";
  if (left === before || left === right) {
    combined.reflection = right;
  } else if (right === before) {
    combined.reflection = left;
  } else if (left && right) {
    combined.reflection = right + "\n" + left;
  } else {
    combined.reflection = left || right;
  }
  return combined;
}

/* 比较上次同步的清单，清空记录时保留另一台设备新添的菜 */
function mergeKitchenHistory(base, local, remote) {
  var before = indexKitchenHistory(base);
  var here = indexKitchenHistory(local);
  var there = indexKitchenHistory(remote);
  var keys = new Set(there.keys());
  for (var key of here.keys()) {
    keys.add(key);
  }
  var result = [];
  for (var id of keys) {
    var record = mergeCookingRecord(before.get(id), here.get(id), there.get(id));
    if (record) {
      result.push(record);
    }
  }
  result.sort(compareCookingDates);
  return result;
}

/* 私房菜按编号比对，菜名相同也可以是两道不同的菜 */
function indexPrivateRecipes(recipes) {
  var result = new Map();
  for (var recipe of recipes) {
    result.set(recipe.id, recipe);
  }
  return result;
}

/* 双方同时改过同一道菜时另存一份，编辑与删除冲突时保留编辑 */
function mergePrivateRecipes(base, local, remote, decision) {
  if (sameKitchenValue(local, base)) {
    return remote.slice();
  }
  if (sameKitchenValue(remote, base)) {
    return local.slice();
  }
  var before = indexPrivateRecipes(base);
  var here = indexPrivateRecipes(local);
  var there = indexPrivateRecipes(remote);
  var result = [];
  var ids = new Set();
  for (var dish of remote.concat(local)) {
    ids.add(dish.id);
  }
  for (var id of ids) {
    var original = before.get(id);
    var left = here.get(id);
    var right = there.get(id);
    if (sameKitchenValue(left, original)) {
      if (right) {
        result.push(right);
      }
    } else if (sameKitchenValue(right, original) || sameKitchenValue(left, right)) {
      if (left) {
        result.push(left);
      }
    } else if (left && right) {
      var copy = clonePlainData(left);
      copy.id = "custom_" + newKitchenId();
      if (!decision.photoSources) {
        decision.photoSources = new Map();
      }
      decision.photoSources.set(copy.id, left.id);
      copy.name = copy.name + "（本机副本）";
      result.push(copy, right);
      decision.copied = true;
    } else {
      result.push(left || right);
    }
  }
  return result;
}

/*
 * base 是上次同步的共同版本，local 和 remote 分别是手机和云端现在的内容
 * 返回合并后的新厨房。只有一端改动时直接采用那一份，两端都改过才逐项比较
 * 遇到需要用户决定的冲突，先在 decision 里记下来，等用户确认后再写入
 */
function mergeKitchen(base, local, remote, decision) {
  if (sameKitchenValue(base, local)) {
    return clonePlainData(remote);
  }
  if (sameKitchenValue(base, remote) || sameKitchenValue(local, remote)) {
    return clonePlainData(local);
  }
  var result = {
    saved: mergeKitchenIds(base.saved, local.saved, remote.saved),
    recipes: mergePrivateRecipes(base.recipes, local.recipes, remote.recipes, decision),
    taste: mergeKitchenTaste(base.taste, local.taste, remote.taste, decision),
    history: mergeKitchenHistory(base.history, local.history, remote.history)
  };
  mergeExtraSections(result, base, local, remote, decision);
  return result;
}
