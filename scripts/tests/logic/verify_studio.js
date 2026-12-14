/* 穷举离线试配组合，使用正式编辑器和烹饪页验证投料、计时及动作 */
const assert = require("node:assert/strict");

/* 检查两人配方的动作和总时长，人数换算由原有用量测试执行 */
function verifyStudioSteps(app, recipe) {
  var seconds = 0;
  for (var step of recipe.steps) {
    var clips = app.buildCookingSequence(step);
    assert.ok(clips.length && clips.length === step.clips.length, recipe.name);
    for (var clip of clips) {
      assert.ok(app.MOTION_GUIDES[clip.name], clip.name);
    }
    seconds = seconds + step.timerSeconds;
  }
  assert.ok(seconds < recipe.cookMinutes * 60, recipe.name);
}

/* 只改一个原料的克重后，正文、调味顺序和总量仍要对应 */
function checkEditedAmounts(app, dish, checkAmounts) {
  var form = app.createEditorFormFromRecipe(dish);
  for (var ingredient of form.ingredients) {
    if (ingredient.id === "cooking_oil") {
      ingredient.grams = 24;
    }
  }
  var result = app.normalizeRecipeEditorForm(form);
  assert.ok(result.valid);
  assert.ok(result.data.steps[0].sauce);
  var cooking = app.createCookingView().computed;
  for (var servings of [1, 2, 4]) {
    checkAmounts(app, cooking, result.data, servings);
  }
}

/* 只使用实际编入安装包的酱汁，不用模拟菜谱代替 */
function verifyStudio(app, checkAmounts) {
  var recipes = app.RECIPE_CURATED_LIBRARY.concat(app.RECIPE_SEARCH_POOL);
  var sources = app.collectSauces(recipes);
  var cooking = app.createCookingView().computed;
  var count = 0;
  for (var sauce of app.STUDIO_SAUCES) {
    var source = sources.get(sauce.source);
    assert.ok(source, sauce.source);
    for (var main of app.STUDIO_MAINS) {
      for (var side of app.STUDIO_SIDES) {
        for (var serving of app.STUDIO_SERVING) {
          var dish = app.composeStudioDish(main, side, sauce, serving, source);
          verifyStudioSteps(app, dish);
          var form = app.createEditorFormFromRecipe(dish);
          var result = app.normalizeRecipeEditorForm(form);
          assert.ok(result.valid, dish.name);
          assert.ok(app.sameKitchenValue(result.data.steps[0].addGrams, source.step.addGrams));
          for (var servings of [1, 2, 4, 12]) {
            checkAmounts(app, cooking, result.data, servings);
          }
          if (main.name === "虾仁") {
            assert.ok(app.hasAvoidedIngredient(result.data, ["shrimp"]));
          }
          if (sauce.pepper) {
            assert.ok(app.hasAvoidedIngredient(result.data, ["green_pepper"]));
          }
          if (main.name === "鸡蛋" && side.name === "洋葱" && serving === "拌面") {
            checkEditedAmounts(app, dish, checkAmounts);
          }
          count = count + 1;
        }
      }
    }
  }
  assert.equal(count, 540);
  console.log("自创菜试配通过", count, "调汁配方", sources.size);
}

module.exports = verifyStudio;
