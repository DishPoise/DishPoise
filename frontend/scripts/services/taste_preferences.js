/* 匹配度按百分制计算。历史评价只调整超出手选范围的分数，权重越大，影响越明显 */
var TASTE_SCORE_MAX = 100;
var TASTE_FEEDBACK_WEIGHT = 0.12;

/* 建立新版口味数据，旧版的连续分数仍用来记录做菜反馈 */
function normalizeTasteChoices(profile) {
  var ranges = {};
  var stored = profile.ranges || {};
  for (var index = 0; index < TASTE_LEVEL_GROUPS.length; index = index + 1) {
    var group = TASTE_LEVEL_GROUPS[index];
    if (!Number.isFinite(profile[group.dimKey])) {
      profile[group.dimKey] = DEFAULT_USER_TASTE_PROFILE[group.dimKey];
    }
    var range = stored[group.key];
    if (!Array.isArray(range) || range.length !== 2) {
      continue;
    }
    var lower = range[0];
    var upper = range[1];
    if (!Number.isInteger(lower) || !Number.isInteger(upper)) {
      continue;
    }
    if (lower >= 0 && upper >= lower && upper < group.options.length) {
      ranges[group.key] = [lower, upper];
    }
  }
  profile.ranges = ranges;
  var ids = [];
  if (Array.isArray(profile.presetIds)) {
    for (var preset of TASTE_STYLE_PRESETS) {
      if (profile.presetIds.includes(preset.id)) {
        ids.push(preset.id);
      }
    }
  }
  profile.presetIds = ids;
  profile.learnFromMeals = profile.learnFromMeals !== false;
  if (!Array.isArray(profile.likedDishIds)) {
    profile.likedDishIds = [];
  }
  if (!Array.isArray(profile.enjoyedCookingIds)) {
    profile.enjoyedCookingIds = [];
  }
  if (!Array.isArray(profile.avoidIngredientIds)) {
    profile.avoidIngredientIds = [];
  }
}

/* 旧版本每个维度只有一个值，按最近的档位迁移为单点区间 */
function normalizeLegacyTasteProfile(profile) {
  profile.ranges = {};
  profile.presetIds = [];
  for (var group of TASTE_LEVEL_GROUPS) {
    if (!Number.isFinite(profile[group.dimKey])) {
      continue;
    }
    var index = nearestTasteIndex(group, profile[group.dimKey]);
    profile.ranges[group.key] = [index, index];
  }
  normalizeTasteChoices(profile);
}

/* 查找与连续分值最接近的刻度，兼容老版本和快捷搭配 */
function nearestTasteIndex(group, value) {
  var best = 0;
  var distance = Infinity;
  for (var index = 0; index < group.options.length; index = index + 1) {
    var gap = Math.abs(value - group.options[index].value);
    if (gap <= distance) {
      best = index;
      distance = gap;
    }
  }
  return best;
}

/* 生成覆盖每一档的范围，和没有选择的空对象分开保存 */
function allTasteRanges() {
  var ranges = {};
  for (var group of TASTE_LEVEL_GROUPS) {
    ranges[group.key] = [0, group.options.length - 1];
  }
  return ranges;
}

/* 多种搭配取各自的最低和最高档，中间档位都包含在内 */
function activeTasteRanges(profile) {
  if (!profile.presetIds || !profile.presetIds.length) {
    return profile.ranges || {};
  }
  if (profile.presetIds.length === TASTE_STYLE_PRESETS.length) {
    return allTasteRanges();
  }
  var ranges = {};
  for (var preset of TASTE_STYLE_PRESETS) {
    if (!profile.presetIds.includes(preset.id)) {
      continue;
    }
    for (var group of TASTE_LEVEL_GROUPS) {
      var index = nearestTasteIndex(group, preset.values[group.dimKey]);
      var range = ranges[group.key];
      if (!range) {
        ranges[group.key] = [index, index];
      } else {
        range[0] = Math.min(range[0], index);
        range[1] = Math.max(range[1], index);
      }
    }
  }
  return ranges;
}

/* 判断某一行是否涵盖全部选项 */
function isFullTasteRange(group, range) {
  return Boolean(range && range[0] === 0 && range[1] === group.options.length - 1);
}

/* 点未选档位扩大范围，点已选端点缩一格，最后一档可以取消 */
function rangeAfterTap(range, index) {
  if (!range) {
    return [index, index];
  }
  var lower = range[0];
  var upper = range[1];
  if (lower === upper && index === lower) {
    return null;
  }
  if (index === lower) {
    return [lower + 1, upper];
  }
  if (index === upper) {
    return [lower, upper - 1];
  }
  if (index < lower || index > upper) {
    return [Math.min(lower, index), Math.max(upper, index)];
  }
  /* 点击区间内部时，把较近的端点移到所点档位 */
  if (index - lower <= upper - index) {
    return [index, upper];
  }
  return [lower, index];
}

/* 手动调整时先保留搭配展开后的范围，再把这一行改成用户选择 */
function setTasteRange(profile, key, range) {
  if (profile.presetIds.length) {
    profile.ranges = activeTasteRanges(profile);
    profile.presetIds = [];
  }
  if (range) {
    profile.ranges[key] = range;
  } else {
    delete profile.ranges[key];
  }
}

/* 根据组名和点击的档位修改对应范围 */
function applyTasteLevelSelection(profile, groupKey, levelIndex) {
  for (var group of TASTE_LEVEL_GROUPS) {
    if (group.key === groupKey && group.options[levelIndex]) {
      var range = activeTasteRanges(profile)[groupKey];
      setTasteRange(profile, groupKey, rangeAfterTap(range, levelIndex));
      return;
    }
  }
}

/* 单选返回档位下标，多选或未选返回 -1 */
function resolveTasteLevelIndex(groupKey, profile) {
  var range = activeTasteRanges(profile)[groupKey];
  if (range && range[0] === range[1]) {
    return range[0];
  }
  return -1;
}

/* 全选与未选择都不参与评分，但界面会明确区分两种状态 */
function tasteSelectionState(ranges) {
  var full = 0;
  var selected = 0;
  for (var group of TASTE_LEVEL_GROUPS) {
    var range = ranges[group.key];
    if (isFullTasteRange(group, range)) {
      full = full + 1;
    } else if (range) {
      selected = selected + 1;
    }
  }
  if (full === TASTE_LEVEL_GROUPS.length) {
    return "all";
  }
  if (selected > 0) {
    return "limited";
  }
  if (full > 0) {
    return "open";
  }
  return "empty";
}

/* 用起止档位描述口味范围 */
function describeTasteRange(group, range) {
  if (!range) {
    return "未选";
  }
  if (isFullTasteRange(group, range)) {
    return "都喜欢";
  }
  var first = group.options[range[0]].label;
  var last = group.options[range[1]].label;
  if (range[0] === range[1]) {
    return first;
  }
  return first + "到" + last;
}

/* 汇总用户选定的口味范围，跳过整行全选的维度 */
function buildTasteSummaryText(profile) {
  var ranges = activeTasteRanges(profile);
  var state = tasteSelectionState(ranges);
  if (state === "empty") {
    return "还没选口味，先随便逛逛";
  }
  if (state === "all" || state === "open") {
    return "口味不限，各种做法都可以";
  }
  var parts = [];
  for (var group of TASTE_LEVEL_GROUPS) {
    var range = ranges[group.key];
    if (!range || isFullTasteRange(group, range)) {
      continue;
    }
    var label = describeTasteRange(group, range);
    if (label === "适中") {
      label = group.label + label;
    }
    parts.push(label);
  }
  return parts.join(" · ");
}

/* 排序前把选中的刻度转换成分值，每次更新推荐列表只需转换一次 */
function buildTasteRules(profile) {
  var ranges = activeTasteRanges(profile);
  var rules = [];
  for (var group of TASTE_LEVEL_GROUPS) {
    var range = ranges[group.key];
    if (!range || isFullTasteRange(group, range)) {
      continue;
    }
    var minimum = group.options[0].value;
    var maximum = group.options[group.options.length - 1].value;
    rules.push({
      key: group.dimKey,
      minimum: minimum,
      maximum: maximum,
      lower: group.options[range[0]].value,
      upper: group.options[range[1]].value,
      learned: profile[group.dimKey],
      useFeedback: followsInterests(profile) && profile.hasFeedback === true
    });
  }
  return rules;
}

/* 范围内各档同分，越界时按距最近端点的差值扣分 */
function scoreTasteRules(rules, vector) {
  if (!rules.length || !vector) {
    return null;
  }
  var penalty = 0;
  var count = 0;
  for (var rule of rules) {
    var value = vector[rule.key];
    if (!Number.isFinite(value)) {
      continue;
    }
    /* 最低档也接纳比刻度更低的值，例如辣度为零 */
    value = Math.max(rule.minimum, Math.min(rule.maximum, value));
    var nearest = Math.max(rule.lower, Math.min(rule.upper, value));
    var distance = Math.abs(value - nearest);
    var span = rule.maximum - rule.minimum;
    if (distance > 0 && rule.useFeedback && Number.isFinite(rule.learned)) {
      /* 自评只轻微调整超出范围的扣分，不移动用户设置的端点 */
      var offset = (nearest - rule.learned) / span;
      var side = Math.sign(value - nearest);
      distance = distance * (1 + side * offset * TASTE_FEEDBACK_WEIGHT);
    }
    penalty = penalty + distance / span;
    count = count + 1;
  }
  if (!count) {
    return null;
  }
  var score = TASTE_SCORE_MAX * (1 - penalty / count);
  return Math.max(0, Math.round(score));
}

/* 菜谱详情与推荐列表使用同一份计算规则 */
function computeTasteMatchScore(profile, vector) {
  if (profile.personalized === false) {
    return null;
  }
  return scoreTasteRules(buildTasteRules(profile), vector);
}
