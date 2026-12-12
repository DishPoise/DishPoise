/* 在独立线程中按正则表达式匹配菜名、食材和风味 */

/* 接收搜索式与候选字段，返回匹配条目的位置或格式错误 */
function matchRecipeFields(event) {
  var search = event.data;
  var pattern = null;
  try {
    pattern = new RegExp(search.query, "iu");
  } catch (error) {
    self.postMessage({ indexes: [], error: "正则表达式格式有误" });
    return;
  }

  var indexes = [];
  for (var index = 0; index < search.fields.length; index = index + 1) {
    var fields = search.fields[index];
    for (var fieldIndex = 0; fieldIndex < fields.length; fieldIndex = fieldIndex + 1) {
      if (pattern.test(fields[fieldIndex])) {
        indexes.push(index);
        break;
      }
    }
  }
  self.postMessage({ indexes: indexes, error: "" });
}

self.onmessage = matchRecipeFields;
