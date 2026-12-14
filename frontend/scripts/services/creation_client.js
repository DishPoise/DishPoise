/* 手机只访问饭事有谱的云函数，电脑继续使用本机模型 */
// 同一个账号短时间内重复提交相同选料时复用结果，按毫秒计算
var CREATION_CACHE_MS = 5 * 60 * 1000;
var CREATION_CLOUD_PATH = "/functions/v1/create-recipe";
var CREATION_ERRORS = {
  login: "登录已过期，请重新登录",
  disabled: "暂时无法创作，可用离线试配",
  busy: "上次创作还在进行，请稍后再试",
  account_limit: "今天的创作次数已用完，明天再来吧",
  project_limit: "今天的名额已用完，可用离线试配",
  input: "请核对食材、忌口和口味要求",
  invalid: "这次不扣次数，换个要求试试",
  provider: "暂时无法创作，可用离线试配",
  quota: "暂时无法核对剩余次数，请稍后再试"
};

/* 生成操作按次计费，遇到网络错误不自动重发 */
async function requestCloudRecipe(auth, username, body, controller) {
  var local = await auth.getSession();
  var session = local.data && local.data.session;
  if (local.error || !session || publicAccount(session.user).username !== username) {
    throw new Error(CREATION_ERRORS.login);
  }
  var headers = {
    apikey: CLOUD_ACCOUNT.publishableKey,
    Authorization: "Bearer " + session.access_token,
    "Content-Type": "application/json"
  };
  var options = {
    method: "POST", headers: headers, body: JSON.stringify(body),
    signal: controller.signal, redirect: "error"
  };

  /* 云端生成耗时比登录长，单独限制等待时间 */
  function timeout() {
    controller.abort();
  }
  var timer = window.setTimeout(timeout, CREATION_RULES.timeoutMs);
  var response;
  var result;
  try {
    response = await fetch(CLOUD_ACCOUNT.url + CREATION_CLOUD_PATH, options);
    result = await response.json();
  } catch (error) {
    throw new Error("连接失败，请检查网络");
  } finally {
    window.clearTimeout(timer);
  }
  if (response.status === 401) {
    throw new Error(CREATION_ERRORS.login);
  }
  if (!result || typeof result !== "object") {
    throw new Error("未收到完整的创作结果");
  }
  if (!response.ok || result.error) {
    var message = CREATION_ERRORS[result.error] || "暂时无法创作，请稍后再试";
    var failure = new Error(message);
    failure.quotaExceeded = result.error === "account_limit" || result.error === "project_limit";
    throw failure;
  }
  if (!Number.isInteger(result.remaining) || result.remaining < 0) {
    throw new Error("未收到完整的创作结果");
  }
  // 手机只显示云端核实的次数和身份，缓存中不保存管理员标记
  var quota = { unlimited: result.unlimited === true, remaining: result.remaining };
  return { quota: quota, recipe: result.recipe };
}

/* 浏览器只给本机预览服务发送食材和做菜要求 */
async function generateOnComputer(selection, controller) {
  if (window.location.protocol === "file:") {
    throw new Error("当前无法生成，可用离线试配");
  }
  /* 给首次加载模型留出时间，超过上限就结束等待 */
  function timeout() {
    controller.abort();
  }
  var timer = window.setTimeout(timeout, CREATION_RULES.timeoutMs);
  var response;
  var result;
  try {
    response = await fetch(CREATION_RULES.path, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(selection), signal: controller.signal
    });
    result = await response.json();
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error("等待生成超时，请重试");
    }
    throw new Error("连接失败，可用离线试配");
  } finally {
    window.clearTimeout(timer);
  }
  if (!response.ok) {
    var message = "生成失败，请稍后重试";
    if (response.status === 503) {
      message = CREATION_ERRORS.disabled;
    } else if (response.status === 429) {
      message = CREATION_ERRORS.busy;
    } else if (response.status === 400) {
      message = CREATION_ERRORS.input;
    }
    var unavailable = new Error(message);
    unavailable.serviceUnavailable = true;
    throw unavailable;
  }
  return result;
}
