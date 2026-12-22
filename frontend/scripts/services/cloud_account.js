/* 项目公开连接信息，注册和登录使用同一个东京项目 */
var CLOUD_ACCOUNT = {
  url: "https://bnhxopdzwpsdybhayqbt.supabase.co",
  publishableKey: "sb_publishable_nNckRZd-SjxJR31slrzfRg_stCMBuH7",
  registration: "/functions/v1/register-username",
  usernamePattern: /^[a-z0-9_一-龥]{3,15}$/,
  sessionKey: "dishpoise.auth.v1",
  // 登录请求超时和下一次重试前的等待时间，单位为毫秒
  timeoutMs: 18000,
  retryDelayMs: 800,
  // 服务端按 UTF-8 字节数限制密码长度，中文字符通常占多个字节
  maxPasswordBytes: 72
};

/* 统一全角字符和大小写，输入法切换后仍可使用同一个账号 */
function normalizeUsername(value) {
  return String(value || "").trim().normalize("NFKC").toLowerCase();
}

/* 与云端注册函数采用同一编码规则，保留域名只作为内部账号标识 */
function accountId(name) {
  var id = "u";
  for (var letter of name) {
    var code = letter.charCodeAt(0).toString(16);
    id = id + code.padStart(4, "0");
  }
  return id + "@dishpoise.invalid";
}

/* 从已验证的身份中读取用户名，昵称可以单独修改 */
function publicAccount(user) {
  var address = user.email || "";
  if (!/^u([0-9a-f]{4}){3,15}@dishpoise\.invalid$/.test(address)) {
    throw new Error("请用饭事有谱账号登录");
  }
  var encoded = address.split("@")[0];
  var username = "";
  for (var index = 1; index < encoded.length; index = index + 4) {
    var code = parseInt(encoded.slice(index, index + 4), 16);
    username = username + String.fromCharCode(code);
  }
  var details = user.user_metadata || {};
  var nickname = String(details.nickname || username).slice(0, PROFILE_LIMITS.nickname);
  var bio = String(details.bio || "").slice(0, PROFILE_LIMITS.biography);
  return { id: user.id, username: username, nickname: nickname, bio: bio };
}

/* Android 使用系统密钥库加密保存登录会话，浏览器只在当前标签页保留 */
function accountStorage() {
  var bridge = getAndroidBridge();
  if (!bridge || !bridge.isPluginAvailable("SecureStorage")) {
    return window.sessionStorage;
  }
  var secure = bridge.Plugins.SecureStorage;

  /* 插件返回空值表示本机没有登录记录 */
  async function getItem(key) {
    var result = await secure.internalGetItem({ prefixedKey: key });
    return result.data;
  }

  /* SDK 交给存储适配器的是会话信息，登录密码只在提交时使用 */
  async function setItem(key, value) {
    await secure.internalSetItem({ prefixedKey: key, data: value });
  }

  /* 退出本机账号后清除相应的加密记录 */
  async function removeItem(key) {
    await secure.internalRemoveItem({ prefixedKey: key });
  }

  return { getItem: getItem, setItem: setItem, removeItem: removeItem };
}

/* 每次请求有独立的超时控制，离线时立即给出提示 */
async function timedAccountFetch(url, options) {
  if (navigator.onLine === false) {
    throw new TypeError("设备已离线");
  }
  var controller = new AbortController();
  /* 等待超过上限时结束当前请求 */
  function cancelRequest() {
    controller.abort();
  }
  var timeout = window.setTimeout(cancelRequest, CLOUD_ACCOUNT.timeoutMs);
  var request = Object.assign({}, options);
  request.signal = controller.signal;
  try {
    return await fetch(url, request);
  } finally {
    window.clearTimeout(timeout);
  }
}

/* 弱网下只为读取操作补试一次，避免重复注册和重复修改资料 */
async function accountFetch(url, options) {
  if (options && options.method && options.method !== "GET") {
    return timedAccountFetch(url, options);
  }
  try {
    var response = await timedAccountFetch(url, options);
    if (response.status < 500) {
      return response;
    }
  } catch (error) {
    if (navigator.onLine === false) {
      throw error;
    }
  }

  /* 给网络切换留出短暂的恢复时间 */
  function delay(resolve) {
    window.setTimeout(resolve, CLOUD_ACCOUNT.retryDelayMs);
  }
  await new Promise(delay);
  return timedAccountFetch(url, options);
}

/* 将官方认证服务的错误转成可以直接显示的提示 */
function accountError(error) {
  if (error.code === "invalid_credentials") {
    return new Error("用户名或密码不正确");
  }
  if (error.status === 429) {
    return new Error("操作频繁，请稍后再试");
  }
  if (error.status === 400 || error.status === 403 || error.status === 401 || error.code === "session_not_found" || error.code === "user_not_found") {
    var expired = new Error("登录已过期，请重新登录");
    expired.status = 401;
    return expired;
  }
  return new Error("连接失败，请检查网络");
}

/* 只在用户点注册时调用云函数，网络中断时不自动重发 */
async function registerUsername(body) {
  var headers = { apikey: CLOUD_ACCOUNT.publishableKey, "Content-Type": "application/json" };
  var options = { method: "POST", headers: headers, body: JSON.stringify(body) };
  var response;
  try {
    response = await timedAccountFetch(CLOUD_ACCOUNT.url + CLOUD_ACCOUNT.registration, options);
  } catch (error) {
    throw new Error("未收到注册结果，请先尝试登录");
  }
  if (response.status === 400) {
    throw new Error("请检查手机号和注册资料");
  }
  if (response.status === 409) {
    throw new Error("用户名已被使用，请换一个");
  }
  if (response.status === 429) {
    throw new Error("注册请求较多，请稍后再试");
  }
  if (response.status !== 201) {
    throw new Error("注册失败，请稍后重试");
  }
  var result = await response.json();
  return result.contactSaved === true;
}

/* 一个页面共用一个 Supabase 客户端，按需恢复和续期本机会话 */
function createCloudAccount() {
  var authSettings = {
    storage: accountStorage(),
    storageKey: CLOUD_ACCOUNT.sessionKey,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false
  };
  var settings = { auth: authSettings, global: { fetch: accountFetch } };
  var client = window.supabase.createClient(CLOUD_ACCOUNT.url, CLOUD_ACCOUNT.publishableKey, settings);

  /* 向创作服务传递当前账号，模型密钥留在云端 */
  async function createDish(username, body, controller) {
    return requestCloudRecipe(client.auth, username, body, controller);
  }

  /* 登录和注册完成后直接读取当前账号资料 */
  async function login(body) {
    var credentials = { email: accountId(body.username), password: body.password };
    var result = await client.auth.signInWithPassword(credentials);
    if (result.error) {
      throw accountError(result.error);
    }
    return publicAccount(result.data.user);
  }

  /* 仅在网络不可用时读取本设备已有会话对应的厨房，不用昵称或输入框选择账号 */
  async function offlineKitchen() {
    var raw = await authSettings.storage.getItem(CLOUD_ACCOUNT.sessionKey);
    if (!raw) {
      return null;
    }
    var session = JSON.parse(raw);
    if (!session.user || !session.user.id || !session.access_token || !session.refresh_token) {
      return null;
    }
    var owner = publicAccount(session.user);
    if (!readStoredJson(KITCHEN_SYNC.key + owner.id)) {
      return null;
    }
    return owner;
  }

  /* 访客启动时跳过网络请求，有会话才向云端核对身份 */
  async function restore() {
    var local = await client.auth.getSession();
    if (local.error) {
      throw accountError(local.error);
    }
    if (!local.data.session) {
      return null;
    }
    var result = await client.auth.getUser();
    if (result.error) {
      throw accountError(result.error);
    }
    return publicAccount(result.data.user);
  }

  /* 昵称和签名写进当前用户的资料，其余偏好保留在设备上 */
  async function save(details) {
    var result = await client.auth.updateUser({ data: details });
    if (result.error) {
      throw accountError(result.error);
    }
  }

  /* 退出这台手机，其他设备继续保持登录 */
  async function logout() {
    var result = await client.auth.signOut({ scope: "local" });
    if (result.error) {
      throw accountError(result.error);
    }
  }

  return {
    login: login,
    restore: restore,
    offlineKitchen: offlineKitchen,
    save: save,
    logout: logout,
    createDish: createDish,
    details: createAccountDetails(client),
    feedback: createFeedbackApi(client),
    kitchen: createKitchenApi(client)
  };
}
