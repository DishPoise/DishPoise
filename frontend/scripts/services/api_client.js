/* 网页使用当前服务地址，Android 安装包可填写自己的 HTTPS 服务地址 */
var API_CONFIG = {
  androidBaseUrl: "",
  // 菜价和在线搜谱的等待上限，单位为毫秒
  timeoutMs: 12000
};

/* 在 Android 安装包中返回 Capacitor 对象，浏览器中返回空值 */
function getAndroidBridge() {
  var bridge = window.Capacitor;
  if (!bridge || typeof bridge.getPlatform !== "function") {
    return null;
  }
  if (bridge.getPlatform() !== "android") {
    return null;
  }
  return bridge;
}

/* 没有独立搜谱服务时使用设备内的相似菜谱匹配，云端创作走独立接口 */
function hasOnlineSearch() {
  var bridge = getAndroidBridge();
  if (bridge) {
    return API_CONFIG.androidBaseUrl.startsWith("https://") && bridge.isPluginAvailable("CapacitorHttp");
  }
  return Boolean(window.location && window.location.protocol !== "file:");
}

/* 发送 JSON 请求，onResult 收到成功数据或表示服务不可用的空值 */
function requestApiJson(method, path, body, onResult) {
  var bridge = getAndroidBridge();
  var headers = { "Accept": "application/json" };
  if (body !== null) {
    headers["Content-Type"] = "application/json";
  }

  /* 原生 HTTP 可以访问部署的 HTTPS 接口，网页预览使用同源请求 */
  if (bridge) {
    requestAndroidJson(bridge, method, path, headers, body, onResult);
    return;
  }

  if (window.location.protocol === "file:") {
    onResult(null);
    return;
  }
  var request = new XMLHttpRequest();
  request.open(method, path);
  request.responseType = "json";
  request.timeout = API_CONFIG.timeoutMs;
  var headerNames = Object.keys(headers);
  for (var index = 0; index < headerNames.length; index = index + 1) {
    var headerName = headerNames[index];
    request.setRequestHeader(headerName, headers[headerName]);
  }
  request.onload = handleWebApiResponse;
  request.onerror = handleApiFailure;
  request.ontimeout = handleApiFailure;
  var requestText = null;
  if (body !== null) {
    requestText = JSON.stringify(body);
  }
  request.send(requestText);

  /* 网页请求完成后读取状态码和数据 */
  function handleWebApiResponse() {
    var data = readApiResponse(request.status, request.response);
    onResult(data);
  }

  /* 网页请求断网或超时时由调用方使用本地数据 */
  function handleApiFailure() {
    onResult(null);
  }
}

/* 通过 Android 原生网络访问已配置的服务，无服务地址时交回空值 */
function requestAndroidJson(bridge, method, path, headers, body, onResult) {
  var baseUrl = API_CONFIG.androidBaseUrl.trim();
  if (!baseUrl.startsWith("https://") || !bridge.isPluginAvailable("CapacitorHttp")) {
    onResult(null);
    return;
  }
  if (baseUrl.endsWith("/")) {
    baseUrl = baseUrl.slice(0, -1);
  }
  var options = {
    url: baseUrl + path,
    method: method,
    headers: headers,
    responseType: "json",
    connectTimeout: API_CONFIG.timeoutMs,
    readTimeout: API_CONFIG.timeoutMs
  };
  if (body !== null) {
    options.data = body;
  }
  var response = bridge.Plugins.CapacitorHttp.request(options);
  response.then(handleAndroidResponse, useLocalData);

  /* 将原生网络结果交给界面 */
  function handleAndroidResponse(result) {
    var data = readApiResponse(result.status, result.data);
    onResult(data);
  }

  /* 原生请求失败后由调用方使用本地数据 */
  function useLocalData() {
    onResult(null);
  }
}

/* 只有成功状态才交回服务数据 */
function readApiResponse(status, data) {
  if (status >= 200 && status < 300) {
    return data;
  }
  return null;
}
