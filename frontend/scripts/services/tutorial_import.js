/* 导入只新增用户自己的菜谱，不用菜名覆盖同名旧菜 */
var AUTO_TUTORIAL_KEY = "dishpoise.autoTutorial.v1";

/* 只比较实际配方，同名但步骤或口味不同的菜应分别保留 */
function findMatchingTutorial(recipes, draft) {
  for (var candidate of recipes) {
    if (!candidate.isCustom || candidate.name !== draft.name || candidate.cookMinutes !== draft.cookMinutes) {
      continue;
    }
    if (!sameKitchenValue(candidate.flavorTags, draft.flavorTags)) {
      continue;
    }
    if (sameKitchenValue(candidate.ingredients, draft.ingredients) && sameKitchenValue(candidate.steps, draft.steps)) {
      return candidate;
    }
  }
  return null;
}

/* 用私房菜编辑器同一套校验和封面规则构造新记录 */
function makeTutorialRecipe(draft) {
  var form = createEditorFormFromRecipe(draft);
  var checked = normalizeRecipeEditorForm(form);
  if (!checked.valid) {
    throw new Error(checked.errorMessage);
  }
  var recipe = {
    id: "custom_" + newKitchenId(),
    isCustom: true,
    baseServings: CREATION_RULES.baseServings,
    tutorialVersion: CREATION_RULES.tutorialVersion,
    tasteVector: checked.data.tasteVector
  };
  applyRecipeFields(recipe, checked.data);
  verifyTutorialTotals(recipe);
  for (var step of recipe.steps) {
    if (!step.clips || !step.clips.length) {
      throw new Error("步骤缺少可用的动作示范");
    }
  }
  return recipe;
}

/* 整批只有一次本地写入，成功后再让页面引用新编号 */
function importTutorials(page, results) {
  var additions = [];
  var links = [];
  for (var result of results) {
    var existing = findRecipeInList(page.recipes, result.tutorialId);
    if (!existing) {
      var draft = makeTutorialRecipe(result.recipe);
      existing = findMatchingTutorial(page.recipes, draft) || findMatchingTutorial(additions, draft);
      if (!existing) {
        additions.push(draft);
        existing = draft;
      }
    }
    links.push(existing);
  }
  if (additions.length) {
    var next = additions.concat(page.recipes);
    if (!saveUserRecipesList(next)) {
      throw new Error("教程未保存，腾出本机空间后可重新导入");
    }
    page.recipes = next;
  }
  for (var index = 0; index < results.length; index = index + 1) {
    results[index].tutorialId = links[index].id;
  }
  return links;
}
