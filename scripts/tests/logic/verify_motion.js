/* 自动核对短片资源、火力变化、用量和全库匹配情况 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const motionFolder = path.resolve(__dirname, "../../../frontend/assets/motions");

/* 每种动作应有两个不同的视角和对应的静态封面 */
function checkAssets(context) {
  const names = Object.keys(context.MOTION_GUIDES);
  for (const name of names) {
    const file = path.join(motionFolder, name);
    const front = fs.readFileSync(file + ".mp4");
    const top = fs.readFileSync(file + "_top.mp4");
    assert.equal(front.toString("ascii", 4, 8), "ftyp", name);
    assert.equal(top.toString("ascii", 4, 8), "ftyp", name);
    assert.ok(!front.equals(top), "两个视角应展示不同画面 " + name);
    assert.ok(fs.existsSync(file + ".webp"));
    assert.ok(fs.existsSync(file + "_top.webp"));
  }
  console.log("双视角动作数", names.length);
}

/* 备料、转火、关火和家电档位应当分开处理 */
function checkHeat(context) {
  const text = "大火烧开后转小火炖十分钟，关火焖五分钟";
  const clips = context.buildCookingSequence({ title: "炖煮", action: text, heat: "大火" });
  assert.equal(clips.length, 3);
  assert.equal(clips[0].heat.level, 6);
  assert.equal(clips[1].heat.level, 2);
  assert.equal(clips[2].heat.level, 0);
  assert.equal(clips[2].heat.label, "关火");
  const custom = context.buildCookingSequence({ title: "煮汤", action: "煮开", heat: "大火转小火" });
  assert.equal(custom[0].heat.label, "大火");
  assert.equal(custom[1].heat.label, "小火");
  assert.ok(clips[0].heat.rhyme.source);
  const appliance = context.buildCookingSequence({ title: "预热", action: "烤箱预热至180℃", heat: "中火" });
  assert.equal(appliance[0].heat.label, "烤箱 180℃");
  assert.equal(appliance[0].heat.level, 0);
  const cold = context.buildCookingSequence({ title: "切块", action: "将番茄切块", heat: "中火" });
  assert.equal(cold[0].heat.onStove, false);
  const unspecified = context.buildCookingSequence({ title: "翻炒", action: "翻炒均匀" });
  assert.equal(unspecified[0].heat.level, 0);
  assert.equal(unspecified[0].heat.label, "火力未注明");
  assert.equal(context.buildCookingSequence({ title: "提醒", action: "不要开大火" }).length, 0);
  assert.equal(context.buildCookingSequence(null).length, 0);
}

/* 核对易混手法的首个示范，不用片段数量代替动作准确度 */
function checkSpecificActions(context) {
  const cases = [
    ["切成约 1.5 厘米的丁", "cubes"], ["切末", "mince"], ["葱白切成小段", "segment"],
    ["蒜拍碎", "crush"], ["拌匀上浆", "coat"], ["锅中爆香葱姜", "aroma"],
    ["挤干水分", "squeeze"], ["捞出沥干", "drain"], ["厨房纸吸干", "dry"],
    ["撇去浮沫", "skim"], ["炒糖色", "caramel"], ["调水淀粉", "starch"],
    ["分次勾芡", "thicken"], ["大火收汁", "reduce"], ["下切末的蒜炒香", "aroma"]
  ];
  for (const example of cases) {
    const sequence = context.buildCookingSequence({ action: example[0], heat: "中火" });
    assert.equal(sequence[0].name, example[1], example[0]);
  }
  const unknown = { action: "挑虾线", heat: "常温", clips: ["旧版片名"] };
  assert.equal(context.buildCookingSequence(unknown).length, 0);
  const known = { action: "勾芡", heat: "中火", clips: ["旧版片名"] };
  assert.equal(context.buildCookingSequence(known)[0].name, "thicken");
  const mixed = { action: "不要勾芡", heat: "中火" };
  assert.equal(context.buildCookingSequence(mixed).length, 0);
}

/* 检查缺少克重或量具时的显示方式和编辑结果 */
function checkAmounts(context) {
  const salt = context.buildMeasuredIngredient({ id: "salt", name: "食盐", grams: 4 }, 2, 2);
  assert.equal(salt.unitCount, 0.8);
  const small = context.buildMeasuredIngredient({ id: "salt", name: "食盐", grams: 0.5 }, 2, 2);
  assert.equal(small.fillRatio, 0.1);
  const fillet = context.buildMeasuredIngredient({ id: "sea_bass", name: "龙利鱼", grams: 200 }, 2, 2);
  assert.equal(fillet.unitCount, null);
  assert.equal(fillet.pictureId, "");
  const sauce = context.buildMeasuredIngredient({ id: "tomato", name: "番茄酱", grams: 15 }, 2, 2);
  assert.equal(sauce.unitCount, null);
  const candy = context.buildMeasuredIngredient({ id: "rock_sugar", name: "冰糖", grams: 12 }, 2, 2);
  assert.equal(context.isSpoonMeasure(candy), false);
  const tomato = context.buildMeasuredIngredient({ id: "tomato", name: "番茄", grams: 300 }, 3, 2);
  assert.equal(tomato.unitCount, 3);
  assert.equal(tomato.grams, 450);
  const unknown = context.buildMeasuredIngredient({ id: "unknown", name: "测试", grams: 40 }, 2, 2);
  assert.equal(unknown.unitCount, null);
  const raw = { id: "garlic", name: "大蒜", grams: null, amountText: "3 瓣" };
  const rows = context.copyEditorIngredients({ ingredients: [raw] });
  const result = context.normalizeEditorIngredients(rows);
  assert.equal(result[0].grams, null);
  assert.equal(result[0].amountText, "3 瓣");
  const steps = context.normalizeEditorSteps([{ title: "加水", action: "加入清水" }]);
  assert.equal(steps[0].heat, "");
}

/* 只统计有文字步骤的现代菜谱，自动匹配和手动选片分开计算 */
function checkCoverage(context) {
  let recipes = context.RECIPES_DATA.concat(context.AI_EXTENDED_RECIPE_KB);
  recipes = recipes.concat(context.RECIPE_CURATED_LIBRARY);
  recipes = recipes.concat(context.RECIPE_SEARCH_POOL);
  let dishCount = 0;
  let stepCount = 0;
  let matchedDishes = 0;
  let matchedSteps = 0;
  let completeDishes = 0;
  for (const recipe of recipes) {
    assert.ok(recipe.steps.length, "缺少文字步骤 " + recipe.name);
    dishCount = dishCount + 1;
    let matched = 0;
    for (const step of recipe.steps) {
      stepCount = stepCount + 1;
      const clips = context.buildCookingSequence(step);
      if (clips.length > 0) {
        matched = matched + 1;
        matchedSteps = matchedSteps + 1;
      }
      for (const clip of clips) {
        assert.ok(context.MOTION_GUIDES[clip.name], recipe.id);
        assert.ok(clip.heat.level >= 0 && clip.heat.level <= 6);
        if (clip.heat.rhyme) {
          assert.ok(context.HEAT_REFERENCES[clip.heat.rhyme.source]);
        }
      }
    }
    if (matched > 0) {
      matchedDishes = matchedDishes + 1;
    }
    if (matched === recipe.steps.length) {
      completeDishes = completeDishes + 1;
    }
  }
  assert.equal(completeDishes, dishCount, "每道菜的每一步都应有演示");
  console.log("自动匹配菜谱", matchedDishes, "/", dishCount, "全部步骤匹配", completeDishes);
  console.log("自动匹配步骤", matchedSteps, "/", stepCount);
  const featured = context.RECIPES_DATA.concat(context.AI_EXTENDED_RECIPE_KB);
  for (const dish of featured) {
    for (const step of dish.steps) {
      assert.ok(context.buildCookingSequence(step).length > 0, "招牌菜缺少演示 " + step.title);
    }
  }
}

/* 使用主测试已载入的正式数据，避免维护另一份菜谱副本 */
function verifyMotion(context) {
  checkAssets(context);
  checkHeat(context);
  checkSpecificActions(context);
  checkAmounts(context);
  checkCoverage(context);
}

module.exports = verifyMotion;
