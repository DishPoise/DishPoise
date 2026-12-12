/* 记录已核对的做法素材与菜谱自带参考视频、步骤图索引 */

var RECIPE_GUIDES = {
  "steamed_bass": {
    "recipeName": "清蒸鲈鱼",
    "imageSource": "https://github.com/Anduin2017/HowToCook/blob/58c1b9af7900a9489c340bca39ef94a9a62314b1/dishes/aquatic/清蒸鲈鱼/清蒸鲈鱼.md",
    "images": [
      { "url": "assets/images/guides/bass_cut.jpg", "caption": "蒸鱼前的改刀方式" },
      { "url": "assets/images/guides/bass_plate.jpg", "caption": "蒸制前把鱼立在盘中" }
    ]
  },
  "tomato_egg": { "recipeName": "西红柿炒鸡蛋", "videoId": "BV1SW4y1f7Tc" },
  "garlic_broccoli": { "recipeName": "西兰花炒虾仁", "videoId": "BV1nv411B78i" },
  "spicy_pork": { "recipeName": "青椒炒肉丝", "videoId": "BV1GM41157Hz" },
  "sour_potato": { "recipeName": "酸辣土豆丝", "videoId": "BV1554y1f7jK" },
  "cola_wings": { "recipeName": "可乐鸡翅", "videoId": "BV1B7VXzZETw" },
  "fish_fragrant_eggplant": { "recipeName": "鱼香茄子", "videoId": "BV1ez421h7SA" },
  "mapo_tofu": { "recipeName": "麻婆豆腐", "videoId": "BV1Ut411e78m" },
  "kung_pao_chicken": { "recipeName": "宫保鸡丁", "videoId": "BV1ai4y1o7EL" },
  "tomato_beef": { "recipeName": "番茄炖牛腩", "videoId": "BV11wyUz3EqA" }
};

/* 按菜谱记录查找有效的手动核对素材编号，未命中时返回空字符串 */
function resolveRecipeGuideKey(recipe) {
  if (!recipe) {
    return "";
  }
  var guideKey = recipe.guideKey;
  if (guideKey === undefined) {
    guideKey = recipe.id;
  }
  if (typeof guideKey === "string" && Object.hasOwn(RECIPE_GUIDES, guideKey)) {
    return guideKey;
  }
  return "";
}

/* 返回菜谱对应的做法图片、参考视频或原文链接，都没有时返回空值 */
function findRecipeGuide(recipe) {
  if (!recipe) {
    return null;
  }
  var guideKey = resolveRecipeGuideKey(recipe);
  if (guideKey) {
    return RECIPE_GUIDES[guideKey];
  }

  var hasOwnVideo = typeof recipe.videoId === "string" && recipe.videoId.length > 0;
  var hasOwnPhotos = Array.isArray(recipe.photos) && recipe.photos.length > 0;
  var hasOwnSource = typeof recipe.sourceUrl === "string" && recipe.sourceUrl.length > 0;
  if (!hasOwnVideo && !hasOwnPhotos && !hasOwnSource) {
    return null;
  }

  var dynamicGuide = {
    recipeName: recipe.name,
    sourceName: recipe.sourceName || "公开来源"
  };
  if (hasOwnVideo) {
    dynamicGuide.videoId = recipe.videoId;
  }
  if (hasOwnPhotos) {
    dynamicGuide.images = recipe.photos;
  }
  if (hasOwnSource && !hasOwnVideo) {
    dynamicGuide.imageSource = recipe.sourceUrl;
  }
  return dynamicGuide;
}
