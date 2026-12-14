/* 缺图菜谱使用的 10 类暖意宣纸水彩封面图 */
var CATEGORY_FALLBACK_COVERS = {
  sichuan: "assets/images/covers/cover_sichuan_wok.webp",
  meat: "assets/images/covers/cover_meat_braise.webp",
  vegetable: "assets/images/covers/cover_vegetable.webp",
  seafood: "assets/images/covers/cover_seafood.webp",
  soup: "assets/images/covers/cover_soup_pot.webp",
  staple: "assets/images/covers/cover_staple_bowl.webp",
  dessert: "assets/images/covers/cover_dessert_bake.webp",
  breakfast: "assets/images/covers/cover_breakfast_snack.webp",
  drink: "assets/images/covers/cover_drink_tea.webp",
  classic: "assets/images/covers/cover_sauce_classic.webp"
};

var CATEGORY_COVER_KEYS = {
  "川菜": "sichuan",
  "荤菜": "meat",
  "素菜": "vegetable",
  "水产": "seafood",
  "汤羹": "soup",
  "主食": "staple",
  "甜点": "dessert",
  "早餐": "breakfast",
  "三明治": "breakfast",
  "半成品": "breakfast",
  "饮品": "drink",
  "酱料": "classic",
  "调味": "classic"
};

/*
 * 品类插画只表示这道菜的类型。先看成菜形式，再看主料，避免虾仁炒饭选到整鱼
 * 鱼香是调味方式，牛油果是水果。配料里的鱼露和蚝油也不决定菜品分类
 */
var COVER_FORMS = [
  { key: "drink", pattern: /果汁|饮料|茶饮|奶昔|豆浆|咖啡|冰沙|奶茶|柠檬水|调饮|特调|酸梅汤|燕麦露/ },
  { key: "dessert", pattern: /冰淇淋|蛋糕|蛋挞|饼干|布丁|奶冻|桃酥|曲奇|甜品|甜点|蛋黄酥|慕斯|提拉米苏/ },
  { key: "soup", pattern: /汤$|汤（|羹$|粥$|汤品|炖汤|煲汤|汤锅/ },
  { key: "breakfast", pattern: /三明治|鸡蛋饼|蛋包吐司|吐司|煎饼|炒蛋$|滑蛋$|蒸蛋$|蒸水蛋$|卧鸡蛋$/ },
  { key: "staple", pattern: /炒饭|焖饭|盖饭|煲仔饭|米饭|肉饭|饭团|拌饭|抓饭|炒面|拌面|面条|意面|面包|水饺|饺子|馄饨|云吞|米线|河粉|馒头|披萨|主食|饭$|面$/ }
];

/* 先找成菜，再看辅料。虾仁炒饭、虾仁蒸蛋和西芹炒虾仁各有自己的配图 */
var DISH_COVER_ROOT = "assets/images/covers/cover_dish_";
var DISH_COVERS = [
  { key: "twice_cooked_pork", pattern: /回锅肉/ },
  { key: "fried_rice", pattern: /炒饭$/ },
  { key: "custard", pattern: /蒸水?蛋$|水蒸蛋$|鸡蛋羹$|蒸鸡蛋$/ },
  { key: "egg", pattern: /炒鸡?蛋$|滑蛋$|炒土鸡蛋$/ },
  { key: "salad", pattern: /沙拉$|色拉$/ },
  { key: "yogurt", pattern: /燕麦杯$|酸奶杯$/ },
  { key: "cookie", pattern: /饼干$|曲奇$|桃酥$|消化饼$/ },
  { key: "pancake", pattern: /葱油饼$|手抓饼$|千层饼$|家常烙饼$/ },
  { key: "purple_yam", pattern: /^(烤|蒸|煮|空气炸锅烤)?紫薯$/ },
  { key: "porridge", pattern: /粥$/ },
  { key: "noodle", pattern: /汤面$|牛肉面$|云吞面$|肉丝面$|虾籽面$|鱼蛋粉$|阳春面$/ },
  { key: "rib_soup", pattern: /排骨.*汤$/ },
  { key: "tofu_soup", pattern: /豆腐.*汤$|白菜炖豆腐$/ },
  { key: "tomato_soup", pattern: /(番茄|西红柿).*汤$/ },
  { key: "braised_tofu", pattern: /麻婆豆腐$|红烧豆腐$|家常豆腐$|鱼香豆腐$|烧豆腐$/ },
  { key: "tofu", pattern: /拌豆腐$|蒸豆腐$|虾仁豆腐$|凉豆腐$/ },
  { key: "shrimp", pattern: /虾仁$|炒虾$/ },
  { key: "prawn", pattern: /大虾$|基围虾$|盐水虾$|白灼虾$|粉丝虾$|油焖虾$|香辣虾$/ },
  { key: "scallop", pattern: /扇贝$|扇贝蒸粉丝$/ },
  { key: "salmon", pattern: /三文鱼$|三文鱼配芦笋$/ },
  { key: "fillet", pattern: /鳕鱼$|龙利鱼$|巴沙鱼$|蒸鱼片$/ },
  { key: "chicken_breast", pattern: /鸡胸肉?$|煎鸡排$/ },
  { key: "chicken", pattern: /烧鸡$|炖鸡腿$|小鸡炖蘑菇$|鸡丁$|大盘鸡$/ },
  { key: "pork_strips", pattern: /肉丝$|炒肉片$|炒肉$/ },
  { key: "pork_belly", pattern: /烧肉$|五花肉$|东坡肉$/ },
  { key: "potato", pattern: /土豆丝$|洋芋丝$/ }
];

var COVER_SEAFOOD = /鱼|虾|蟹|扇贝|鲜贝|海螺|海参|花甲|蛤蜊|蛏子|生蚝|海鲜|鳝/;
var COVER_MEAT = /肉|排骨|鸡|鸭|牛|羊|猪|五花|鹅|香肠|腊肠|猪蹄/;

/* 菜谱、私房菜编辑器和图片加载失败时共用同一个分类判断 */
function selectCategoryFallbackCover(recipe) {
  var name = String(recipe.name || "").trim();
  var category = recipe.category || "";
  for (var cover of DISH_COVERS) {
    if (cover.pattern.test(name)) {
      return DISH_COVER_ROOT + cover.key + ".webp";
    }
  }
  if (category === "饮品" || category === "甜点" || category === "酱料" || category === "调味") {
    return CATEGORY_FALLBACK_COVERS[CATEGORY_COVER_KEYS[category]];
  }
  for (var form of COVER_FORMS) {
    if (form.pattern.test(name)) {
      return CATEGORY_FALLBACK_COVERS[form.key];
    }
  }

  var main = name;
  if (Array.isArray(recipe.ingredients)) {
    for (var item of recipe.ingredients) {
      if (item.isMain) {
        main = main + " " + item.name;
      }
    }
  }
  main = main.replace(/鱼香|鱼露|木鱼花|鸡精|鸡蛋|鸡腿菇|鸡枞菌|牛油果|牛奶|牛至|羊肚菌|猪油|虾皮/g, "");
  if (category === "水产" || COVER_SEAFOOD.test(main)) {
    return CATEGORY_FALLBACK_COVERS.seafood;
  }
  if (category === "素菜" || category === "主食") {
    return CATEGORY_FALLBACK_COVERS[CATEGORY_COVER_KEYS[category]];
  }
  var tags = recipe.flavorTags || [];
  if (category === "川菜" || /回锅|麻辣|干锅|水煮肉|辣子鸡|宫保/.test(name) || tags.includes("香辣")) {
    return CATEGORY_FALLBACK_COVERS.sichuan;
  }
  if (COVER_MEAT.test(main)) {
    return CATEGORY_FALLBACK_COVERS.meat;
  }
  if (Object.prototype.hasOwnProperty.call(CATEGORY_COVER_KEYS, category)) {
    return CATEGORY_FALLBACK_COVERS[CATEGORY_COVER_KEYS[category]];
  }
  if (/鸡蛋|蛋卷|早餐/.test(name)) {
    return CATEGORY_FALLBACK_COVERS.breakfast;
  }
  return CATEGORY_FALLBACK_COVERS.vegetable;
}

/* 本机照片或旧链接失效时只换一次插画，不修改用户保存的原图 */
function useCoverFallback(event, recipe) {
  var image = event.currentTarget;
  var replacement = selectCategoryFallbackCover(recipe);
  if (image.getAttribute("src") !== replacement) {
    image.setAttribute("src", replacement);
  }
}

/*
 * 判断封面地址是否属于旧版矢量 SVG 占位图（含旧版内置 SVG 与 SVG DataURL）
 * 参数 imageUrl 为待检查的图片路径或地址
 * 返回布尔值，命中旧版 SVG 返回 true
 */
function isLegacySvgCoverUrl(imageUrl) {
  var cleanUrl = String(imageUrl || "").trim().toLowerCase();
  if (cleanUrl.length === 0) {
    return false;
  }
  if (cleanUrl.indexOf("data:image/svg+xml") === 0) {
    return true;
  }
  if (cleanUrl === "assets/images/spicy_pork.svg" || cleanUrl.indexOf("/spicy_pork.svg") >= 0) {
    return true;
  }
  return false;
}

/*
 * 根据菜名、风味标签文本与食材列表匹配对应的水彩品类封面
 * 参数 dishName 为菜名，flavorTagsText 为空格分隔的风味标签，ingredientsList 为食材数组
 * 返回水彩品类封面路径
 */
function selectCoverImageForDraft(dishName, flavorTagsText, ingredientsList) {
  var tagList = splitFlavorTags(flavorTagsText);
  var safeIngredients = [];
  if (Array.isArray(ingredientsList)) {
    safeIngredients = ingredientsList;
  }
  return selectCategoryFallbackCover({
    name: String(dishName || "").trim(),
    category: "",
    flavorTags: tagList,
    ingredients: safeIngredients
  });
}

/*
 * 统一解析菜谱展示封面图，有实拍图优先用实拍图，缺图或命中旧版 SVG 时匹配暖意宣纸水彩品类封面
 * 参数 recipe 为菜谱对象
 * 返回可用图片路径或 DataURL
 */
function resolveRecipeDisplayImage(recipe) {
  if (!recipe) {
    return CATEGORY_FALLBACK_COVERS.classic;
  }
  if (recipe.image && String(recipe.image).trim().length > 0 && !isLegacySvgCoverUrl(recipe.image)) {
    return recipe.image;
  }
  var credit = PHOTO_CREDITS[recipe.name];
  if (credit && credit.url) {
    return credit.url;
  }
  if (Array.isArray(recipe.photos)) {
    for (var index = 0; index < recipe.photos.length; index = index + 1) {
      var photo = recipe.photos[index];
      var caption = photo.caption || "";
      if (photo.url && (caption === recipe.name || caption === recipe.name + "成品")) {
        return photo.url;
      }
    }
  }
  return selectCategoryFallbackCover(recipe);
}
