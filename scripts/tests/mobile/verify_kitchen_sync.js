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

/* 在暂停模式下模拟关掉扩展同步、重新开启和退出账号，保留设备上的原件 */
function testExtraSettings() {
  var page = document.querySelector("#app")._vnode.component.proxy;
  var guestStock = [{ id: "egg", name: "鸡蛋", grams: 120 }];
  saveExtraPart("stock", guestStock);
  var original = localStorage.getItem(KITCHEN_KEYS.stock);
  var profile = localStorage.getItem(STORAGE_KEYS.account);
  var cache = startKitchenCache(page, false);
  cache.paused = true;
  writeStoredJson(KITCHEN_SYNC.key + "extras", cache);
  page.joinKitchen("extras", {});
  var ask = window.confirmChange;
  var confirmed = false;

  /* 控制用户在确认框中点取消或确定，其他保存逻辑仍由页面执行 */
  function respond(title, message, button, onConfirm) {
    if (confirmed) {
      onConfirm();
    }
  }

  window.confirmChange = respond;
  try {
    page.changeExtraSync(true, true);
    var cancelled = !page.extrasEnabled && !activeKitchen.cache.local.stock;
    confirmed = true;
    page.changeExtraSync(true, false);
    var empty = page.extrasEnabled && !page.stock.length;
    page.changeExtraSync(false, false);
    page.changeExtraSync(true, true);
    var merged = page.extrasEnabled && page.stock[0].grams === 120;
    page.accountState.dietaryGoal = "muscle_gain";
    saveUserAccountState(page.accountState);
    page.stock[0].grams = 250;
    page.saveKitchenList("stock");
    page.changeExtraSync(false, false);
    var restored = page.stock[0].grams === 120 && !activeKitchen.cache.local.stock;
    page.changeExtraSync(true, false);
    var resumed = page.stock[0].grams === 250 && page.accountState.dietaryGoal === "muscle_gain";
    page.leaveKitchen();
    var untouched = original === localStorage.getItem(KITCHEN_KEYS.stock);
    var guest = profile === localStorage.getItem(STORAGE_KEYS.account);
    return [cancelled, empty, merged, restored, resumed, untouched, guest, !page.extrasEnabled];
  } finally {
    window.confirmChange = ask;
  }
}

/* 用隔离页面展示刚登录时的同步入口，不连接真实账号 */
function showSyncEntry(loggedIn) {
  var page = document.querySelector("#app")._vnode.component.proxy;
  page.activeTab = "profile";
  page.profileSubPage = "main";
  page.accountState.isLoggedIn = loggedIn;
}

/* 测试使用临时浏览器的最后一页，避免影响其他交互测试 */
async function verifyKitchenSync(page) {
  await page.evaluate(showSyncEntry, true);
  await page.getByLabel("个人信息设置", { exact: true }).click();
  await page.locator(".settings-menu").getByText("厨房云同步").click();
  var entry = page.locator(".kitchen-sync");
  await entry.getByRole("button", { name: "合并本机内容" }).waitFor();
  await entry.getByRole("button", { name: "只用云端内容" }).waitFor();
  assert.doesNotMatch(await entry.innerText(), /东京|访客数据|压缩|KiB/);
  await page.evaluate(showSyncEntry, false);
  var comparison = await page.evaluate(compareKitchenVersions);
  assert.deepEqual(comparison, [true, 2, 2, [1, 2], 2, true, true, true]);
  var sync = await page.evaluate(simulateKitchenSync);
  var saved = ["garlic_broccoli", "steamed_bass", "tomato_egg"];
  assert.deepEqual(sync, [saved, 3, true, true, true, true, true]);
  var extra = await page.evaluate(testExtraSettings);
  assert.deepEqual(extra, [true, true, true, true, true, true, true, true]);
}

module.exports = verifyKitchenSync;
