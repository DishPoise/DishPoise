/* 网页、Android 和本机服务共用这些公开规则。只在对象外写注释，让 Python 能直接按 JSON 读取 */

// 接口的相对地址。两种 AI 请求共用的请求体上限按字节计
var REQUEST_RULES = {
  "recipes": "/api/v1/recipes",
  "market": "/api/v1/market/today",
  "search": "/api/v1/ai/resolve-recipe",
  "maxBodyBytes": 16384
};

// 首页每次追加的卡片数独立于只读接口的分页大小，二者的起点和上限在这里核对
var PAGE_RULES = {
  "homeSize": 24,
  "firstPage": 1,
  "defaultSize": 10,
  "maxSize": 50,
  "maxPage": 10000
};

// 关键词上限按字符计。正则超时按毫秒计，网页还需要给后台线程留出启动时间
var CATALOG_RULES = {
  "maxKeyword": 80,
  "maxFields": 12,
  "regexSymbols": ".^$*+?()[]{}|\\",
  "workerTimeoutMs": 1200,
  "serverTimeoutMs": 100
};

// 首页帮选和编辑器搜谱发送的摘要大小不同，候选数都要小于或等于服务端上限
// 编辑器分别限制菜名和食材输入，服务端还检查两项的字符总数
var SEARCH_RULES = {
  "maxCandidates": 30,
  "maxQueryChars": 500,
  "editor": {
    "inputChars": 160,
    "candidates": 25,
    "ingredients": 8,
    "steps": 6
  },
  "meal": {
    "candidates": 16,
    "ingredients": 5,
    "ingredientChars": 14,
    "titleChars": 40
  }
};
