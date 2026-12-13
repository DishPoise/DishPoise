/* 服务端确认身份后才更新账号状态，访客始终可以使用本机菜谱 */
function createAccountView() {
  var cloud = null;
  var reconnect = false;

  /* 云端认证暂时不可用时，其余页面仍可使用 */
  function createAccountState() {
    return {
      accountConfigured: false,
      authBusy: false,
      authMessage: "",
      checkingConnection: false,
      connectionMessage: ""
    };
  }

  /* 只有已登录的厨房账号才能使用云端创作 */
  async function useCloudCreation(body, controller) {
    if (!cloud || !this.accountState.isLoggedIn) {
      throw new Error("登录后即可创作，也可以使用离线试配");
    }
    return cloud.createDish(this.accountState.username, body, controller);
  }

  /* 在当前网络测试登录服务，不触发注册或登录 */
  async function checkConnection() {
    if (this.checkingConnection) {
      return;
    }
    this.checkingConnection = true;
    this.connectionMessage = "正在连接登录服务";
    this.connectionMessage = await checkAccountConnection();
    this.checkingConnection = false;
  }

  /* 从个人名片直达登录表单 */
  function openAccountSettings() {
    this.handleOpenProfileSettings();
    this.$nextTick(this.scrollToAccount);
  }

  /* 等设置页显示后再滚动到账号区域 */
  function scrollToAccount() {
    this.$refs.accountSection.scrollIntoView({ block: "start" });
  }

  /* 只有云端确认身份后才显示登录标记 */
  function useAccount(info) {
    this.accountState.nickname = info.nickname;
    this.accountState.username = info.username;
    this.accountState.bio = info.bio;
    this.accountState.isLoggedIn = true;
    this.joinKitchen(info.id, cloud.kitchen);
    this.authForm.username = "";
    this.authForm.nickname = "";
    this.authMessage = "";
    reconnect = false;
  }

  /* SDK 随应用一起加载，失败时保留访客功能 */
  function mountAccount() {
    try {
      cloud = createCloudAccount();
      this.accountConfigured = true;
      window.addEventListener("online", this.reconnectAccount);
      this.restoreAccount();
    } catch (error) {
      this.authMessage = "账号组件未能启动，请重新打开应用";
    }
  }

  /* 仅在上一次会话核对因网络中断而失败时恢复 */
  function reconnectAccount() {
    if (reconnect && !this.authBusy && !this.accountState.isLoggedIn) {
      this.restoreAccount();
    }
  }

  /* 卸载页面时停止监听网络变化 */
  function unmountAccount() {
    window.removeEventListener("online", this.reconnectAccount);
  }

  /* 刷新应用时向数据库确认这次登录是否仍有效 */
  async function restoreAccount() {
    if (!this.accountConfigured) {
      return;
    }
    this.authBusy = true;
    try {
      var info = await cloud.restore();
      if (info) {
        this.useAccount(info);
      }
    } catch (error) {
      reconnect = error.status !== 401;
      this.authMessage = error.message || "暂时无法恢复登录";
    } finally {
      this.authBusy = false;
    }
  }

  /* 注册与登录分别调用对应的后端接口 */
  async function submitAuthForm() {
    if (!this.accountConfigured || this.authBusy || this.savingProfile) {
      return;
    }
    var username = normalizeUsername(this.authForm.username);
    var password = this.authForm.password;
    var name = this.authForm.nickname.trim();
    if (!CLOUD_ACCOUNT.usernamePattern.test(username)) {
      this.authMessage = "用户名用 3 至 15 个汉字、英文字母、数字或下划线";
      return;
    }
    var size = new TextEncoder().encode(password).length;
    // 表情等字符可能占两个编码单元，按实际字符数检查下限
    if (Array.from(password).length < PROFILE_LIMITS.minPasswordLength || !password.trim()) {
      this.authMessage = "密码至少需要 " + PROFILE_LIMITS.minPasswordLength + " 个字符";
      return;
    }
    if (size > CLOUD_ACCOUNT.maxPasswordBytes) {
      this.authMessage = "密码过长，请缩短到 " + CLOUD_ACCOUNT.maxPasswordBytes + " 字节以内";
      return;
    }
    if (this.authTabMode === "register" && !name) {
      this.authMessage = "请填写厨房昵称";
      return;
    }
    if (navigator.onLine === false) {
      this.authMessage = "当前离线，联网后即可登录";
      return;
    }
    this.authBusy = true;
    this.authMessage = "";
    var registered = false;
    try {
      var body = { username: username, password: password, nickname: name };
      if (this.authTabMode === "register") {
        await registerUsername(body);
        registered = true;
      }
      var info = await cloud.login(body);
      this.useAccount(info);
      this.handleCloseProfileSettings();
      vant.showToast("欢迎，" + info.nickname);
    } catch (error) {
      this.authMessage = error.message || "暂时连不上账号服务，请稍后重试";
      if (registered) {
        this.authTabMode = "login";
        this.authMessage = "注册成功，请输入密码登录";
      }
    } finally {
      this.authForm.password = "";
      this.authBusy = false;
    }
  }

  /* 只同步昵称和签名，城市与饮食偏好仍由当前设备保存 */
  async function saveOnlineProfile() {
    var details = { nickname: this.accountState.nickname, bio: this.accountState.bio };
    try {
      await cloud.save(details);
    } catch (error) {
      if (error.status === 401) {
        this.leaveKitchen();
        this.accountState.isLoggedIn = false;
        this.accountState.username = "";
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
      await this.flushKitchen();
      await cloud.logout();
      this.leaveKitchen();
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
    mounted: mountAccount,
    beforeUnmount: unmountAccount,
    watch: { profileSubPage: clearPassword, authTabMode: clearPassword },
    methods: {
      useCloudCreation: useCloudCreation,
      checkConnection: checkConnection,
      useAccount: useAccount,
      restoreAccount: restoreAccount,
      reconnectAccount: reconnectAccount,
      openAccountSettings: openAccountSettings,
      scrollToAccount: scrollToAccount,
      saveOnlineProfile: saveOnlineProfile,
      handleSubmitAuthForm: submitAuthForm,
      handleLogoutAccount: logoutAccount
    }
  };
}
