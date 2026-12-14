/* 只替换重复的分类封面。插画在显示时生成，不写进私房菜或同步数据 */
var DISH_PAPERS = ["#f3d9b8", "#dde6cc", "#f7e6be", "#dae6e4", "#f3d4c6", "#eadfc8"];
var DISH_RIMS = ["#276961", "#ae4625", "#3b6079", "#6a713e", "#8c5946"];
// 盘中食材按重量区分主体与点缀，避免一小撮葱占满半个盘子
var ART_LAYOUT = { pile: 30, light: 14, flecks: 22, rotationStep: 2.4 };
var DISH_FOODS = [
  { pattern: /黑米|黑芝麻|奥利奥|咖啡|可可/, color: "#67412d", shape: "piece" },
  { pattern: /小米|红薯|芒果|柚子|南瓜|橙汁/, color: "#f0ac34", shape: "cube" },
  { pattern: /豆浆|冬瓜|薏米|梨|莲子|百合|银耳|面条|粉丝|挂面|芋头/, color: "#fff2cc", shape: "cube" },
  { pattern: /红豆|红枣|酸梅|花生仁/, color: "#ae4c32", shape: "piece" },
  { pattern: /芥兰|芥蓝|油麦菜|西芹|牛油果|绿豆|葱/, color: "#619349", shape: "leaf" },
  { pattern: /番茄|西红柿|草莓|红椒|红枣|辣椒|山楂/, color: "#cf482c", shape: "slice" },
  { pattern: /胡萝卜|南瓜|芒果|橙子|三文鱼|木瓜/, color: "#ee8734", shape: "piece" },
  { pattern: /虾/, color: "#ec8357", shape: "shrimp" },
  { pattern: /鸡蛋|蛋黄|玉米|柠檬|菠萝|香蕉/, color: "#efb82a", shape: "piece" },
  { pattern: /黄瓜|苦瓜|西葫芦|秋葵|青椒|猕猴桃/, color: "#7ea851", shape: "slice" },
  { pattern: /青菜|包菜|白菜|菠菜|芹菜|花菜|西蓝花|芦笋|豌豆|韭|蒜苗|香菜|生菜|西兰花|油菜|菜心|茼蒿|水芹|娃娃菜|豆角/, color: "#509049", shape: "leaf" },
  { pattern: /紫薯|蓝莓|紫甘蓝|茄子|洋葱|葡萄/, color: "#965e83", shape: "slice" },
  { pattern: /木耳|黑米|巧克力|奥利奥|可可|海带|紫菜|黑芝麻/, color: "#49332d", shape: "piece" },
  { pattern: /豆腐|山药|萝卜|奶酪|鱼片|鳕鱼|龙利鱼|牛奶|酸奶/, color: "#fff1cb", shape: "cube" },
  { pattern: /土豆|笋|藕|面包|花生|燕麦|面粉|腐竹|芋头/, color: "#dfad5e", shape: "cube" },
  { pattern: /牛肉|牛腩|牛腱|五花|排骨|猪|肉末|里脊|腊肠|红烧|羊肉|肉片|肉丝/, color: "#a54f2a", shape: "piece" },
  { pattern: /鸡|鸭|菇|香干|油豆腐|烤麸|栗子/, color: "#c27a39", shape: "piece" },
  { pattern: /鱼|贝|蟹|蛤|鱿|鲍|米饭|糯米|大米|银耳/, color: "#fff2ce", shape: "piece" }
];
var DISH_CUTS = {
  slice: '<ellipse rx="23" ry="17"/><ellipse rx="17" ry="12" fill="#fff5bf" opacity=".47"/><path d="M-9 -5L-5 4M1 -6L4 5M10 -4L12 3" fill="none"/>',
  cube: '<path d="M-19 -9L8 -17L22 -7L20 12L-7 19L-21 8Z"/><path d="M-19 -9L-6 1L22 -7L8 -17Z" fill="#fff" opacity=".47"/><path d="M-6 1L-7 18"/>',
  piece: '<path d="M-24 0Q-18 -14 -7 -12Q11 -20 22 -6Q27 8 12 13L-8 15Q-22 12 -24 0Z"/><path d="M-13 -6L5 -10" stroke="#fff4c4" opacity=".64"/>',
  leaf: '<path d="M-26 7Q-29 -6 -16 -7Q-14 -19 0 -12Q10 -17 23 -4Q20 9 10 8Q1 20 -11 11Z"/><path d="M-23 8L14 -4M-5 2L-10 -6M3 0L9 6" fill="none" stroke="#c3d788"/>',
  shrimp: '<path d="M11 8C-1 16 -18 3 -6 -3L8 -2L17 -16L18 -4L25 1L8 3C-7 -26 -32 -8 -21 10Q-6 27 11 8Z"/><path d="M-19 -9L-11 -3M-23 2L-14 3M-16 13L-9 10" stroke="#ffddac"/>',
  strip: '<path d="M-32 -4Q-7 -8 29 -6L32 3L-30 6Z"/><path d="M-26 -1L22 -3" stroke="#ffebba" opacity=".65"/>'
};
var artworkCache = new WeakMap();

/* 用固定的菜名种子安排配色和摆盘，刷新或翻页时插画不会随机改变 */
function artworkSeed(name) {
  var seed = 0;
  for (var letter of name) {
    seed = (seed * 31 + letter.charCodeAt(0)) % 1000003;
  }
  return seed;
}

/* 取配方里的主料和点缀色，避免让盐、糖、油盖过主菜 */
function illustratedFoods(recipe) {
  var foods = [];
  var garnish = [];
  for (var item of recipe.ingredients) {
    if (!item.isMain && !/葱|青椒|胡萝卜|辣椒|香菜|蒜苗|芝麻|草莓|蓝莓/.test(item.name)) {
      continue;
    }
    for (var food of DISH_FOODS) {
      if (food.pattern.test(item.name)) {
        if (item.isMain) {
          foods.push(food);
        } else {
          garnish.push(food);
        }
        break;
      }
    }
  }
  return foods.concat(garnish);
}

/* 主料集中在盘中，菜名含“丝”的做法用细条表现 */
function plateArt(recipe, foods, seed, rim) {
  var soup = /汤|羹|粥|炖/.test(recipe.name);
  var broth = "#e9c890";
  if (soup) {
    broth = "#e0ab57";
  } else if (/红烧|酱|辣|回锅/.test(recipe.name)) {
    broth = "#b8582c";
  }
  var art = '<ellipse cx="198" cy="169" rx="131" ry="87" fill="#754622" opacity=".19"/>';
  art = art + '<g transform="translate(200 144) rotate(-8)" stroke="#59452f" stroke-linejoin="round" stroke-width="2.4">';
  art = art + '<ellipse rx="134" ry="94" fill="#fffbee"/><ellipse rx="126" ry="87" fill="none" stroke="' + rim + '" stroke-width="5"/>';
  art = art + '<ellipse rx="110" ry="75" fill="' + broth + '" stroke="#bb9660"/>';
  if (/面$|面条|粉丝|米线|意面|拌面|拉面/.test(recipeBaseTitle(recipe.name))) {
    for (var offset = -40; offset <= 40; offset = offset + 10) {
      art = art + '<path transform="translate(0 ' + offset + ')" d="M-87 0Q-54 -34 -10 0T89 0" fill="none" stroke="#ffecb3" stroke-width="7"/>';
    }
  }
  var pieces = ART_LAYOUT.pile;
  if (soup || /面$|米线/.test(recipeBaseTitle(recipe.name))) {
    pieces = ART_LAYOUT.light;
  }
  for (var index = pieces; index > 0; index = index - 1) {
    var angle = index * ART_LAYOUT.rotationStep + seed;
    var radius = Math.sqrt(index / pieces);
    var left = Math.round(92 * radius * Math.cos(angle));
    var top = Math.round(58 * radius * Math.sin(angle));
    var food = foods[(index + seed) % foods.length];
    if (index % 2 === 0) {
      food = foods[0];
    }
    var shape = food.shape;
    if (/丝/.test(recipe.name) && shape !== "leaf") {
      shape = "strip";
    }
    var turn = (index * 47 + seed) % 160 - 80;
    var scale = 0.7 + index % 5 * 0.12;
    if (food !== foods[0]) {
      scale = scale * 0.78;
    }
    art = art + '<g transform="translate(' + left + ' ' + top + ') rotate(' + turn + ') scale(' + scale.toFixed(2) + ')" fill="' + food.color + '">';
    art = art + DISH_CUTS[shape] + '</g>';
  }
  if (/鲤鱼|鲈鱼|鲫鱼|黄鱼|鲳鱼|鳜鱼/.test(recipe.name) && !/片|丁|块|丸/.test(recipe.name)) {
    art = art + '<path d="M-101 0Q-58 -58 59 -15L103 -33L94 0L103 33L59 16Q-58 58 -101 0Z" fill="#db9956"/>';
    art = art + '<circle cx="-71" cy="-6" r="6" fill="#433522"/><path d="M-51 -24Q-36 0 -51 24M-23 -17L-8 12M9 -15L23 10M38 -9L48 7" stroke-width="5" fill="none"/>';
  }
  // 明暗笔触打散大色块，轮廓线在小屏也能辨认
  for (var fleck = 0; fleck < ART_LAYOUT.flecks; fleck = fleck + 1) {
    var position = seed + fleck * 13;
    var distance = 15 + (seed + fleck * 31) % 75;
    var horizontal = Math.round(distance * Math.cos(position));
    var vertical = Math.round(distance * 0.56 * Math.sin(position));
    art = art + '<path transform="translate(' + horizontal + ' ' + vertical + ') rotate(' + position % 180 + ')" d="M0 0l6 1" stroke="#fff4c4" stroke-width="4"/>';
  }
  return art + '</g>';
}

/* 饮品和甜点用杯子或点心盘，分别画出配料层次 */
function sweetArt(recipe, foods, seed, rim) {
  var color = foods[0].color;
  var top = foods[foods.length - 1].color;
  var art = '<g transform="translate(200 155)" stroke="#664630" stroke-width="3" stroke-linejoin="round">';
  art = art + '<ellipse cy="58" rx="107" ry="32" fill="#fffbee" stroke="' + rim + '"/>';
  if (/冰淇淋|冰激凌/.test(recipe.name)) {
    art = art + '<circle cx="-36" cy="-14" r="45" fill="#fff1d2"/><circle cx="34" cy="-14" r="45" fill="' + color + '"/>';
    art = art + '<circle cy="-57" r="46" fill="' + top + '"/><path d="M-91 -3Q0 24 91 -3Q75 72 0 70Q-75 72 -91 -3Z" fill="' + rim + '"/>';
  } else if (recipe.category === "饮品" || /杯|奶昔|茶|露|饮|咖啡/.test(recipe.name)) {
    art = art + '<path d="M-73 -72L-52 60Q0 91 52 60L73 -72" fill="#fff8d9"/>';
    art = art + '<path d="M-66 -49L-49 55Q0 82 49 55L66 -49Z" fill="' + color + '"/>';
    art = art + '<ellipse cy="-52" rx="67" ry="21" fill="' + top + '"/>';
    art = art + '<path d="M-47 -40L-36 39M-26 48L-25 52" stroke="white" opacity=".7" stroke-width="8"/>';
    art = art + '<path d="M18 -51L54 -110L83 -110" stroke="' + rim + '" stroke-width="8" fill="none"/>';
  } else {
    art = art + '<path d="M-90 -17L42 -70L94 -19V36L29 69L-90 34Z" fill="' + color + '"/>';
    art = art + '<path d="M-89 9L29 41L93 12" stroke="#fff3cd" stroke-width="10" fill="none"/>';
    art = art + '<path d="M-90 -17L42 -70Q91 -58 94 -19L29 14Z" fill="' + top + '"/>';
  }
  for (var index = 0; index < 7; index = index + 1) {
    var left = (seed + index * 37) % 88 - 44;
    var height = (seed + index * 19) % 22 - 53;
    var ingredient = foods[index % foods.length];
    art = art + '<g transform="translate(' + left + ' ' + height + ') scale(.48)" fill="' + ingredient.color + '">' + DISH_CUTS[ingredient.shape] + '</g>';
  }
  return art + '</g>';
}

/* 只有本地固定的颜色、形状和数字能进入 SVG，菜名和原料文本不写入标签 */
function dishArtwork(recipe) {
  var original = resolveRecipeDisplayImage(recipe);
  if (!recipe || !original.startsWith("assets/images/covers/") || !recipe.ingredients) {
    return original;
  }
  // 单菜有专用插画且不分版本时保留原图，如烤紫薯、蒸蛋和整只大虾
  if (original.startsWith(DISH_COVER_ROOT) && /紫薯$|蒸水蛋$|油焖大虾$|白灼虾$|饼干$|曲奇$|桃酥$/.test(recipe.name)) {
    return original;
  }
  if (artworkCache.has(recipe)) {
    return artworkCache.get(recipe);
  }
  var foods = illustratedFoods(recipe);
  if (!foods.length) {
    return original;
  }
  var seed = artworkSeed(recipe.name);
  var paper = DISH_PAPERS[seed % DISH_PAPERS.length];
  var rim = DISH_RIMS[seed % DISH_RIMS.length];
  var art = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 290">';
  art = art + '<path fill="' + paper + '" d="M0 0H400V290H0Z"/>';
  art = art + '<path d="M-30 10L154 300M-50 10L134 300M300 -20L455 205" stroke="#fff" opacity=".55" stroke-width="9"/>';
  if (recipe.category === "甜点" || recipe.category === "饮品" || /燕麦杯|酸奶杯/.test(recipe.name)) {
    art = art + sweetArt(recipe, foods, seed, rim);
  } else {
    art = art + '<path d="M75 219L297 266M70 230L295 278" stroke="#855738" stroke-linecap="round" stroke-width="7"/>';
    art = art + plateArt(recipe, foods, seed, rim);
  }
  var url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(art + "</svg>");
  artworkCache.set(recipe, url);
  return url;
}
