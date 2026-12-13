/* 服务端确认身份后才更新账号状态，访客始终可以使用本机菜谱 */
function createAccountView() {
  var prefix = "/api/v1/account/";
  var headers = { "Content-Type": "application/json", "X-DishPoise": "app" };

  /* Android 使用部署的 HTTPS 后端，网页预览使用同源服务 */
  function accountConfigured() {
    var bridge = getAndroidBridge();
    if (bridge) {
      return API_CONFIG.androidBaseUrl.startsWith("https://") && bridge.isPluginAvailable("CapacitorHttp");
    }
    return window.location.protocol === "https:" || ["localhost", "127.0.0.1"].includes(window.location.hostname);
  }

  /* 只有支持账号接口的环境才显示登录表单 */
  function createAccountState() {
    return { accountConfigured: accountConfigured(), authBusy: false, authMessage: "" };
  }

  /* 交给浏览器或原生网络组件携带会话 Cookie */
  async function sendAccountRequest(action, data) {
    var bridge = getAndroidBridge();
    var path = prefix + action;
    if (bridge) {
      var base = API_CONFIG.androidBaseUrl.replace(/\/$/, "");
      return bridge.Plugins.CapacitorHttp.request({
        url: base + path,
        method: "POST",
        headers: headers,
        data: data,
        connectTimeout: API_CONFIG.timeoutMs,
        readTimeout: API_CONFIG.timeoutMs,
        responseType: "json"
      });
    }
    var controller = new AbortController();
    /* 超时后允许用户重试 */
    function stopWaiting() {
      controller.abort();
    }
    var timeout = window.setTimeout(stopWaiting, API_CONFIG.timeoutMs);
    try {
      var response = await fetch(path, {
        method: "POST",
        credentials: "same-origin",
        headers: headers,
        signal: controller.signal,
        body: JSON.stringify(data)
      });
      var result = await response.json();
      return { status: response.status, data: result };
    } finally {
      window.clearTimeout(timeout);
    }
  }

  /* 统一处理网络中断及后端返回的表单提示 */
  async function accountRequest(action, data) {
    var response;
    try {
      response = await sendAccountRequest(action, data);
    } catch (error) {
      throw new Error("账号服务连接失败，请稍后再试");
    }
    if (response.status !== 200 || !response.data) {
      var message = "账号服务暂不可用";
      if (response.data && response.data.error) {
        message = response.data.error;
      }
      var failure = new Error(message);
      failure.status = response.status;
      throw failure;
    }
    return response.data;
  }

  /* 手机号仅显示服务端返回的掩码，密码在提交后清空 */
  function useAccount(info) {
    if (!info.phone || !info.nickname) {
      throw new Error("账号资料不完整，请重新登录");
    }
    this.accountState.nickname = info.nickname;
    this.accountState.phone = info.phone;
    this.accountState.bio = info.bio || "";
    this.accountState.isLoggedIn = true;
    this.authForm.phone = "";
    this.authForm.nickname = "";
    this.authMessage = "";
  }

  /* 刷新应用时向数据库确认这次登录是否仍有效 */
  async function restoreAccount() {
    if (!this.accountConfigured) {
      return;
    }
    this.authBusy = true;
    try {
      var info = await accountRequest("session", {});
      this.useAccount(info);
    } catch (error) {
      if (error.status !== 401) {
        this.authMessage = error.message;
      }
    } finally {
      this.authBusy = false;
    }
  }

  /* 注册与登录分别调用对应的后端接口 */
  async function submitAuthForm() {
    if (!this.accountConfigured || this.authBusy || this.savingProfile) {
      return;
    }
    var phone = this.authForm.phone.trim();
    var password = this.authForm.password;
    var name = this.authForm.nickname.trim();
    if (!/^1[3-9][0-9]{9}$/.test(phone)) {
      this.authMessage = "请输入 11 位手机号";
      return;
    }
    var tooShort = password.length < PROFILE_LIMITS.minPasswordLength;
    if (tooShort || password.length > PROFILE_LIMITS.maxPasswordLength) {
      this.authMessage = "密码长度需为 " + PROFILE_LIMITS.minPasswordLength + " 至 " + PROFILE_LIMITS.maxPasswordLength + " 位";
      return;
    }
    if (this.authTabMode === "register" && !name) {
      this.authMessage = "请填写厨房昵称";
      return;
    }
    this.authBusy = true;
    this.authMessage = "";
    try {
      var body = { phone: phone, password: password, nickname: name };
      var info = await accountRequest(this.authTabMode, body);
      this.useAccount(info);
      vant.showToast("欢迎，" + info.nickname);
    } catch (error) {
      this.authMessage = error.message;
    } finally {
      this.authForm.password = "";
      this.authBusy = false;
    }
  }

  /* 只同步昵称和签名，城市与饮食偏好仍由当前设备保存 */
  async function saveOnlineProfile() {
    var details = { nickname: this.accountState.nickname, bio: this.accountState.bio };
    try {
      await accountRequest("profile", details);
    } catch (error) {
      if (error.status === 401) {
        this.accountState.isLoggedIn = false;
        this.accountState.phone = "";
        this.authMessage = "登录已过期，请重新登录";
      }
      throw error;
    }
  }

  /* 确认服务端已撤销会话后恢复访客状态 */
  async function logoutAccount() {
    if (this.authBusy || this.savingProfile) {
      return;
    }
    this.authBusy = true;
    try {
      await accountRequest("logout", {});
      this.accountState = loadUserAccountState();
      this.currentServings = this.accountState.defaultServings;
      this.authTabMode = "login";
      this.authMessage = "";
      vant.showToast("已退出登录");
    } catch (error) {
      vant.showToast(error.message);
    } finally {
      this.authBusy = false;
    }
  }

  /* 离开设置页时释放未提交的密码 */
  function clearPassword() {
    this.authForm.password = "";
  }

  return {
    data: createAccountState,
    mounted: restoreAccount,
    watch: { profileSubPage: clearPassword, authTabMode: clearPassword },
    methods: {
      useAccount: useAccount,
      saveOnlineProfile: saveOnlineProfile,
      handleSubmitAuthForm: submitAuthForm,
      handleLogoutAccount: logoutAccount
    }
  };
}
