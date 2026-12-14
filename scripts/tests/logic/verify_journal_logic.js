/* 只使用内存中的模拟记录，覆盖个性化开关、删除和两端修改 */
const assert = require("node:assert/strict");

/* 关闭推荐后，调换口味、预算、库存和历史都不应改变目录顺序 */
function checkStandardOrder(app) {
  const view = app.createHomeView();
  const page = view.data();
  page.userTasteProfile = app.emptyKitchen().taste;
  page.userTasteProfile.personalized = false;
  page.userTasteProfile.ranges.saltLevel = [0, 0];
  page.marketPrices = app.MARKET_PRICES_LIST;
  page.modernRecipes = app.RECIPES_DATA.slice();
  page.currentServings = 2;
  page.stockIndex = { tomato: 600, egg: 300 };
  page.cookHistory = [{ recipeId: "steamed_bass" }];
  page.accountState = { dailyBudgetYuan: 1 };

  const entries = view.computed.baseRanking.call(page).entries;
  assert.equal(entries.length, page.modernRecipes.length);
  for (let index = 0; index < entries.length; index = index + 1) {
    const entry = entries[index];
    assert.equal(entry.recipe, page.modernRecipes[index]);
    assert.equal(entry.tasteMatch, null);
    assert.equal(entry.stockMatch, undefined);
    assert.equal(app.computeTasteMatchScore(page.userTasteProfile, entry.recipe.tasteVector), null);
  }
  page.userTasteProfile.avoidIngredientIds = ["tomato"];
  page.fridgeOnly = true;
  const filtered = view.computed.baseRanking.call(page).entries;
  assert.ok(filtered.length < entries.length);
  for (const entry of filtered) {
    assert.ok(entry.stockMatch);
    assert.equal(app.hasAvoidedIngredient(entry.recipe, ["tomato"]), false);
  }
}

/* 另一台设备进行收藏、改心得或新增记录时，不应把已删除的原文同步回来 */
function checkJournalMerge(app) {
  const base = app.emptyKitchen();
  const first = { recordId: "first", recipeId: "tomato_egg", cookedAt: 1, reflection: "盐少一点" };
  const second = { recordId: "second", recipeId: "tomato_egg", cookedAt: 2, reflection: "多留汤" };
  const added = { recordId: "third", recipeId: "steamed_bass", cookedAt: 3 };
  base.history = [second, first];
  const local = app.clonePlainData(base);
  const remote = app.clonePlainData(base);
  local.history.pop();
  local.taste.personalized = false;
  remote.saved.push("steamed_bass");
  remote.history.unshift(added);
  const merged = app.mergeKitchen(base, local, remote, {});
  assert.equal(merged.history.length, 2);
  assert.equal(merged.history[0].recordId, "third");
  assert.equal(merged.history[1].recordId, "second");
  assert.equal(merged.taste.personalized, false);
  assert.equal(merged.saved[0], "steamed_bass");

  local.history = [];
  const cleared = app.mergeKitchen(base, local, remote, {});
  assert.equal(cleared.history.length, 1);
  assert.equal(cleared.history[0].recordId, "third");
  remote.history[1].reflection = "留汁拌饭";
  const updated = app.mergeKitchen(base, local, remote, {});
  assert.equal(updated.history.length, 2);
  assert.equal(updated.history[1].reflection, "留汁拌饭");
  local.history.push(Object.assign({}, second, { reflection: "加一点葱" }));
  const both = app.mergeKitchen(base, local, remote, {});
  assert.equal(both.history.length, 2);
  assert.match(both.history[1].reflection, /加一点葱/);
  assert.match(both.history[1].reflection, /留汁拌饭/);
  assert.ok(app.sameKitchenValue(both, app.mergeKitchen(both, both, both, {})));
}

/* 模拟两端分别修改星级和心得，未评价时不改变口味分 */
function verifyReviewChange(app) {
  const dish = app.RECIPES_DATA[0];
  const taste = app.emptyKitchen().taste;
  const page = { personalized: true, userTasteProfile: taste };
  const entry = { recipeId: dish.id, recordId: "test", stars: null, feedbackLabel: "" };
  const history = [entry];
  const empty = app.mealReview();
  assert.ok(app.storeMealReview(page, history, entry, empty, dish));
  assert.equal(page.userTasteProfile.hasFeedback, false);
  assert.equal(entry.stars, null);
  const rated = { stars: 4, tags: ["too_salty"] };
  assert.ok(app.storeMealReview(page, history, entry, rated, dish));
  assert.equal(entry.stars, 4);
  const after = app.clonePlainData(page.userTasteProfile);
  assert.ok(app.storeMealReview(page, history, entry, rated, dish));
  assert.ok(app.sameKitchenValue(after, page.userTasteProfile));
  const previous = app.clonePlainData(entry);
  const remote = Object.assign({}, previous, { reflection: "留点汤汁" });
  assert.ok(app.storeMealReview(page, history, entry, empty, dish));
  assert.ok(app.sameKitchenValue(taste, page.userTasteProfile));
  assert.equal(entry.stars, null);
  entry.reviewedAt = previous.reviewedAt + 1;
  const merged = app.mergeCookingRecord(previous, entry, remote);
  assert.equal(merged.stars, null);
  assert.equal(merged.reflection, "留点汤汁");
  assert.equal(app.mealReview({ stars: 3, feedbackLabel: "有点辣" }).tags[0], "too_spicy");
}

/* 旧版本没有开关时默认开启，不能覆盖另一台设备明确的关闭操作 */
function verifyJournalLogic(app) {
  const old = app.emptyKitchen();
  delete old.taste.personalized;
  const page = { userTasteProfile: old.taste };
  assert.equal(app.createTasteView().computed.personalized.call(page), true);
  const revised = app.clonePlainData(old);
  revised.taste.personalized = false;
  const other = app.clonePlainData(old);
  other.taste.avoidIngredientIds.push("shrimp");
  const merged = app.mergeKitchen(old, revised, other, {});
  assert.equal(merged.taste.personalized, false);
  assert.equal(merged.taste.avoidIngredientIds[0], "shrimp");
  checkStandardOrder(app);
  checkJournalMerge(app);
  verifyReviewChange(app);
}

module.exports = verifyJournalLogic;
