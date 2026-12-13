/* 在隔离的浏览器中模拟版本竞争，测试过程不连接线上数据库 */
const assert = require("node:assert/strict");

/* 第一次保存时模拟另一台设备抢先更新，第二次保存期间再添加一个本地收藏 */
async function simulateKitchenSync() {
  var page = document.querySelector("#app")._vnode.component.proxy;
  var cloud = { revision: 0, kitchen: emptyKitchen() };
  var writes = 0;
  var guestIds = ["tomato_egg"];
  saveBookmarkedIds(guestIds);
  page.savedRecipeIds = guestIds.slice();
  var guestText = localStorage.getItem(STORAGE_KEYS.savedIds);

  /* 每次读取模拟独立的网络返回值 */
  async function read() {
    return clonePlainData(cloud);
  }

  /* 模拟云端乐观锁，只接受版本号相符的写入 */
  async function write(owner, revision, plan) {
    writes = writes + 1;
    if (writes === 1) {
      cloud.kitchen.saved.push("steamed_bass");
      cloud.revision = 1;
      return false;
    }
    if (revision !== cloud.revision) {
      return false;
    }
    if (writes === 2) {
      page.handleToggleBookmark("garlic_broccoli");
    }
    cloud.kitchen = clonePlainData(plan.target);
    cloud.blocks = plan.blocks;
    cloud.bytes = measureKitchenBlocks(plan.blocks, revision + 1).bytes;
    cloud.revision = revision + 1;
    return { revision: cloud.revision, bytes: cloud.bytes };
  }

  var api = { read: read, write: write };
  page.joinKitchen("first", api);
  page.enableKitchen(true);
  await waitForKitchen(page);
  await page.syncKitchenNow();
  await page.syncKitchenNow();
  var saved = cloud.kitchen.saved.slice();
  saved.sort();
  var uploads = writes;
  page.toggleKitchenPause();
  page.handleToggleBookmark("tomato_egg");
  await page.syncKitchenNow();
  var paused = writes === uploads && cloud.kitchen.saved.includes("tomato_egg");
  page.leaveKitchen();
  var visitor = localStorage.getItem(STORAGE_KEYS.savedIds) === guestText;
  page.joinKitchen("second", api);
  var isolated = !page.kitchenEnabled && page.savedRecipeIds.length === 1;
  page.joinKitchen("first", api);
  var pending = page.kitchenPaused && !page.savedRecipeIds.includes("tomato_egg");
  page.toggleKitchenPause();
  await waitForKitchen(page);
  var removed = !cloud.kitchen.saved.includes("tomato_egg");
  page.leaveKitchen();
  return [saved, uploads, paused, visitor, isolated, pending, removed];

  /* 模拟接口立即返回，只等待本轮同步处理完毕 */
  async function waitForKitchen(current) {
    while (current.kitchenBusy) {
      await Promise.resolve();
    }
  }
}

/* 两台设备改同一道菜和同一口味时，原件、照片与旧下厨记录都应保留 */
function compareKitchenVersions() {
  var base = emptyKitchen();
  var recipe = clonePlainData(RECIPES_DATA[0]);
  recipe.id = "custom_test";
  recipe.isCustom = true;
  base.recipes.push(recipe);
  var local = clonePlainData(base);
  var remote = clonePlainData(base);
  local.recipes[0].name = "葱香版";
  local.recipes[0].image = "data:image/jpeg;base64,AAAA";
  remote.recipes[0].name = "蒜香版";
  local.taste.ranges.saltLevel = [0, 0];
  remote.taste.ranges.saltLevel = [1, 2];
  local.taste.avoidIngredientIds = ["egg"];
  remote.taste.avoidIngredientIds = ["tomato"];
  var old = { recipeId: recipe.id, dateText: "12-12", stars: 4 };
  local.history = [old, old];
  remote.history = [old];
  var decision = {};
  var outgoing = kitchenForCloud(local);
  mergeKitchen(base, outgoing, remote, decision);
  var chosen = { choice: "remote" };
  var result = mergeKitchen(base, outgoing, remote, chosen);
  var restored = restoreKitchenPhotos(result, local, chosen);
  var repeat = mergeKitchen(result, result, result, {});
  var valid = sameKitchenValue(repeat, result);
  var noPhoto = !JSON.stringify(result).includes("base64");
  var gotPhoto = restored.recipes[0].image === local.recipes[0].image;
  return [
    decision.needsChoice, result.recipes.length, result.history.length,
    result.taste.ranges.saltLevel, result.taste.avoidIngredientIds.length, valid, noPhoto, gotPhoto
  ];
}

/* 测试使用临时浏览器的最后一页，避免影响其他交互测试 */
async function verifyKitchenSync(page) {
  var comparison = await page.evaluate(compareKitchenVersions);
  assert.deepEqual(comparison, [true, 2, 2, [1, 2], 2, true, true, true]);
  var sync = await page.evaluate(simulateKitchenSync);
  var saved = ["garlic_broccoli", "steamed_bass", "tomato_egg"];
  assert.deepEqual(sync, [saved, 3, true, true, true, true, true]);
}

module.exports = verifyKitchenSync;
