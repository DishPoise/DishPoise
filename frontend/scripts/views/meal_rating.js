/* 新记录和旧记录共用同一组评价选项，不评价时星级为空 */
var OPPOSITE_FEEDBACK = {
  too_salty: "too_bland",
  too_bland: "too_salty",
  too_spicy: "want_spicier",
  want_spicier: "too_spicy"
};

/* 旧记录只存中文标签，打开编辑时恢复选中的选项 */
function mealReview(record) {
  var review = { stars: 0, tags: [] };
  if (!record) {
    return review;
  }
  review.stars = record.stars || 0;
  var labels = String(record.feedbackLabel || "").split("、");
  for (var option of FEEDBACK_TAG_OPTIONS) {
    if (labels.includes(option.label)) {
      review.tags.push(option.id);
    }
  }
  return review;
}

/* 沿用原有记录格式，使旧版也能读出星级和口味说明 */
function writeMealReview(record, review) {
  var labels = [];
  for (var tag of review.tags) {
    labels.push(getFeedbackLabelById(tag));
  }
  record.stars = review.stars || null;
  record.feedbackLabel = labels.join("、");
  record.reviewedAt = Date.now();
}

/* 只撤回这次评价造成的分值变化，保留其余记录和手动设置 */
function undoMealEffect(profile, effect) {
  var previous = clonePlainData(profile);
  if (!effect) {
    return previous;
  }
  for (var dimension of TASTE_DIMENSIONS) {
    var key = dimension.key;
    if (Number.isFinite(effect[key])) {
      previous[key] = clampTasteValue(previous[key] - effect[key], 25, 100);
    }
  }
  return previous;
}

/* 保存一次评价，改心得或重复点保存不会再学习一次 */
function storeMealReview(page, history, record, review, recipe) {
  if (sameKitchenValue(mealReview(record), review)) {
    return saveCookHistoryRecords(history);
  }
  writeMealReview(record, review);
  if (!page.personalized || !followsInterests(page.userTasteProfile) || record.skipLearning) {
    return saveCookHistoryRecords(history);
  }
  var previous = undoMealEffect(page.userTasteProfile, record.tasteEffect);
  var next = previous;
  var wasFirst = !previous.hasFeedback;
  if (record.tasteEffect && record.tasteEffect.wasFirst) {
    wasFirst = true;
  }
  if (review.stars || review.tags.length) {
    next = applyCookingFeedbackToProfile(previous, recipe || {}, review.stars, review.tags);
    record.tasteEffect = { wasFirst: wasFirst };
    for (var dimension of TASTE_DIMENSIONS) {
      var key = dimension.key;
      record.tasteEffect[key] = next[key] - previous[key];
    }
  } else {
    delete record.tasteEffect;
    if (wasFirst) {
      next.hasFeedback = false;
      for (var item of history) {
        if (item.tasteEffect) {
          next.hasFeedback = true;
          break;
        }
      }
    }
  }
  if (!saveKitchenFeedback(next, history)) {
    return false;
  }
  page.userTasteProfile = next;
  return true;
}

/* 星级和标签均可选，清空评价时保留用户手写的心得 */
function createRatingControl() {
  /* 每个表单只操作自己的草稿 */
  function ratingState() {
    return { options: FEEDBACK_TAG_OPTIONS };
  }

  /* 再点取消，同一维度只保留最后一次选择 */
  function selectTag(id) {
    var tags = this.review.tags;
    var current = tags.indexOf(id);
    if (current >= 0) {
      tags.splice(current, 1);
      return;
    }
    if (id === "just_right") {
      this.review.tags = [id];
      return;
    }
    var next = [];
    for (var tag of tags) {
      if (tag !== "just_right" && tag !== OPPOSITE_FEEDBACK[id]) {
        next.push(tag);
      }
    }
    next.push(id);
    this.review.tags = next;
  }

  /* 取消星级和标签，不涉及记录的删除 */
  function clearRating() {
    this.review.stars = 0;
    this.review.tags = [];
  }

  return {
    template: "#meal-rating-template",
    props: ["review"],
    data: ratingState,
    methods: { selectTag: selectTag, clearRating: clearRating }
  };
}
