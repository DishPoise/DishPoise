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
  "调味": "classic"
};

/*
 * 判断文本中是否命中任意关键词
 * 参数 sourceText 为待检查文本，keywordList 为关键词数组
 * 返回布尔值
 */
function containsAnyKeyword(sourceText, keywordList) {
  if (!sourceText || !Array.isArray(keywordList)) {
    return false;
  }
  var index = 0;
  for (index = 0; index < keywordList.length; index = index + 1) {
    if (sourceText.indexOf(keywordList[index]) >= 0) {
      return true;
    }
  }
  return false;
}

/*
 * 按菜品来源、分类、菜名与主料匹配最贴合的水彩品类封面
 * 参数 recipe 为菜谱对象
 * 返回对应品类封面路径
 */
function selectCategoryFallbackCover(recipe) {
  var category = String(recipe.category || "").trim();
  var recipeName = String(recipe.name || "").trim();
  var tagsText = "";
  if (Array.isArray(recipe.flavorTags)) {
    tagsText = recipe.flavorTags.join(" ");
  }

  var ingredientNames = [];
  if (Array.isArray(recipe.ingredients)) {
    var ingredientIndex = 0;
    for (ingredientIndex = 0; ingredientIndex < recipe.ingredients.length; ingredientIndex = ingredientIndex + 1) {
      var ingredientName = String(recipe.ingredients[ingredientIndex].name || "").trim();
      if (ingredientName.length > 0) {
        ingredientNames.push(ingredientName);
      }
    }
  }
  var titleAndTags = recipeName + " " + tagsText;
  var fullContext = titleAndTags + " " + ingredientNames.join(" ");

  // 古籍文献先匹配明确的大类（汤、水产、茶饮、主食），其余统一走古法调味膳方插画
  if (recipe.sourceType === "ancient") {
    if (containsAnyKeyword(recipeName, ["汤", "羹", "煲"])) {
      return CATEGORY_FALLBACK_COVERS.soup;
    }
    if (containsAnyKeyword(recipeName, ["鱼", "虾", "蟹", "鳗", "鲤", "鲫", "螺", "蚌", "鳖"])) {
      return CATEGORY_FALLBACK_COVERS.seafood;
    }
    if (containsAnyKeyword(recipeName, ["茶", "饮", "浆", "露", "汤饮", "酒"])) {
      return CATEGORY_FALLBACK_COVERS.drink;
    }
    if (containsAnyKeyword(recipeName, ["粥", "饭", "面", "饼", "糕", "馒"])) {
      return CATEGORY_FALLBACK_COVERS.staple;
    }
    return CATEGORY_FALLBACK_COVERS.classic;
  }

  /* 荤菜中带有川味特征的菜优先使用川菜封面 */
  if (category === "荤菜" && containsAnyKeyword(titleAndTags, ["辣", "麻", "川", "水煮", "回锅", "毛血旺", "干锅"])) {
    return CATEGORY_FALLBACK_COVERS.sichuan;
  }
  if (Object.prototype.hasOwnProperty.call(CATEGORY_COVER_KEYS, category)) {
    var coverKey = CATEGORY_COVER_KEYS[category];
    return CATEGORY_FALLBACK_COVERS[coverKey];
  }

  // 厨具专题（一口大锅、电饭煲、烤箱、空气炸锅、微波炉）按菜名与风味语义细分
  if (containsAnyKeyword(fullContext, ["鱼", "虾", "蟹", "贝", "螺", "鱿鱼", "花甲", "三文鱼", "鳕鱼", "海鲜", "蛤蜊", "排骨海带"])) {
    if (containsAnyKeyword(recipeName, ["排骨", "汤"]) && !containsAnyKeyword(recipeName, ["鱼", "虾", "蟹", "贝"])) {
      return CATEGORY_FALLBACK_COVERS.soup;
    }
    return CATEGORY_FALLBACK_COVERS.seafood;
  }
  if (containsAnyKeyword(recipeName, ["汤", "羹", "粥", "煲仔"]) && recipeName.indexOf("煲饭") < 0 && recipeName.indexOf("焖饭") < 0) {
    return CATEGORY_FALLBACK_COVERS.soup;
  }
  if (containsAnyKeyword(recipeName, ["茶", "奶", "饮", "冰粉", "果汁", "豆浆", "咖啡", "酒", "莫吉托"])) {
    return CATEGORY_FALLBACK_COVERS.drink;
  }
  if (containsAnyKeyword(recipeName, ["蛋糕", "蛋挞", "饼干", "布丁", "甜", "酥", "派", "吐司布丁", "松饼", "薯片"])) {
    return CATEGORY_FALLBACK_COVERS.dessert;
  }
  if (containsAnyKeyword(recipeName, ["饭", "面", "粉", "饺", "包", "饼", "馍", "炒河粉", "意面", "炒年糕", "焖饭"])) {
    return CATEGORY_FALLBACK_COVERS.staple;
  }
  if (containsAnyKeyword(titleAndTags, ["川", "辣", "麻", "湘", "红油", "水煮", "干锅"])) {
    return CATEGORY_FALLBACK_COVERS.sichuan;
  }
  if (containsAnyKeyword(fullContext, ["肉", "排骨", "鸡", "鸭", "牛", "羊", "猪", "五花", "翅", "肠"])) {
    return CATEGORY_FALLBACK_COVERS.meat;
  }
  if (containsAnyKeyword(recipeName, ["蛋", "吐司", "三明治", "薯条", "烤肠", "茄子", "玉米"])) {
    return CATEGORY_FALLBACK_COVERS.breakfast;
  }
  if (category === "烤箱") {
    return CATEGORY_FALLBACK_COVERS.dessert;
  }
  if (category === "空气炸锅") {
    return CATEGORY_FALLBACK_COVERS.breakfast;
  }
  if (category === "电饭煲") {
    return CATEGORY_FALLBACK_COVERS.staple;
  }
  return CATEGORY_FALLBACK_COVERS.vegetable;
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
      if (photo.url && (caption.includes("成品") || caption.includes(recipe.name))) {
        return photo.url;
      }
    }
  }
  return selectCategoryFallbackCover(recipe);
}
