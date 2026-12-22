/* 服务端确认身份后才更新账号状态，访客始终可以使用本机菜谱 */
function createAccountView() {
  var cloud = null;
  var reconnect = false;

  /* 云端认证暂时不可用时，其余页面仍可使用 */
  function createAccountState() {
    return {
      accountConfigured: false,
      offlineKitchenOpen: false,
      authBusy: false
    };
  }

  /* 只有已登录的厨房账号才能使用云端创作 */
  async function useCloudCreation(body, controller) {
    if (this.offlineKitchenOpen) {
      throw new Error("联网确认账号后即可创作");
    }
    if (!cloud || !this.accountState.isLoggedIn) {
      throw new Error("登录后即可创作，也可以使用离线试配");
    }
    return cloud.createDish(this.accountState.username, body, controller);
  }

  /* 齿轮和自创页共用账号弹窗，登录后仍可继续原先的选料 */
  function openAccountSettings() {
    this.openProfilePanel("account");
  }

  /* 只有云端确认身份后才显示登录标记 */
  function useAccount(info) {
    this.accountState.nickname = info.nickname;
    this.accountState.username = info.username;
    this.accountState.bio = info.bio;
    this.accountState.isLoggedIn = true;
    var sameOwner = this.offlineKitchenOpen && activeKitchen && activeKitchen.owner === info.id;
    this.offlineKitchenOpen = false;
    if (sameOwner) {
      this.syncKitchenNow();
    } else {
      this.joinKitchen(info.id, cloud.kitchen);
    }
    this.connectDetails(cloud.details, info.id);
    this.authForm.username = "";
    this.authForm.nickname = "";
    reconnect = false;
  }

  /* SDK 随应用一起加载，失败时保留访客功能 */
  function mountAccount() {
    try {
      cloud = createCloudAccount();
      this.feedbackApi = cloud.feedback;
      this.accountConfigured = true;
      window.addEventListener("online", this.reconnectAccount);
      document.addEventListener("visibilitychange", this.reconnectAccount);
      this.restoreAccount();
    } catch (error) {
      this.accountConfigured = false;
    }
  }

  /* 仅在上一次会话核对因网络中断而失败时恢复 */
  function reconnectAccount() {
    if (document.hidden || navigator.onLine === false) {
      return;
    }
    if (reconnect && !this.authBusy && (!this.accountState.isLoggedIn || this.offlineKitchenOpen)) {
      this.restoreAccount();
    }
  }

  /* 手动同步时先恢复已验证的身份，再交给正常的同步流程 */
  function requestKitchenSync() {
    if (this.offlineKitchenOpen) {
      this.restoreAccount();
      return;
    }
    this.syncKitchenNow();
  }

  /* 卸载页面时停止监听网络变化 */
  function unmountAccount() {
    window.removeEventListener("online", this.reconnectAccount);
    document.removeEventListener("visibilitychange", this.reconnectAccount);
  }

  /* 启动离线时使用已有账号缓存，重新联网后才开启云端操作 */
  async function showOfflineKitchen() {
    if (this.offlineKitchenOpen) {
      return true;
    }
    var info = await cloud.offlineKitchen();
    if (!info) {
      return false;
    }
    this.offlineKitchenOpen = true;
    this.accountState.avatarPhoto = "";
    this.joinKitchen(info.id, cloud.kitchen);
    if (!this.kitchenEnabled) {
      this.offlineKitchenOpen = false;
      return false;
    }
    this.accountState.username = info.username;
    this.accountState.nickname = info.nickname;
    this.accountState.bio = info.bio;
    this.accountState.isLoggedIn = true;
    reconnect = true;
    return true;
  }

  /* 身份被撤销或已退出时切回访客，保留原账号的本机存档 */
  function showGuest() {
    this.leaveKitchen();
    this.offlineKitchenOpen = false;
    this.connectDetails(null, "");
    this.accountState = loadUserAccountState();
    this.currentServings = this.accountState.defaultServings;
    reconnect = false;
  }

  /* 断网可以打开缓存，服务器明确拒绝会话时不能以离线身份继续访问 */
  async function restoreAccount() {
    if (!this.accountConfigured || this.authBusy) {
      return;
    }
    this.authBusy = true;
    try {
      if (navigator.onLine === false && await showOfflineKitchen.call(this)) {
        return;
      }
      var info = await cloud.restore();
      if (info) {
        this.useAccount(info);
      } else if (this.offlineKitchenOpen) {
        showGuest.call(this);
      }
    } catch (error) {
      if (error.status === 401) {
        showGuest.call(this);
      } else {
        reconnect = true;
        try {
          if (await showOfflineKitchen.call(this)) {
            return;
          }
        } catch (unreadable) {
          vant.showToast("暂时无法打开本机厨房，请联网后重试");
          return;
        }
      }
      vant.showToast(error.message || "暂时无法恢复登录");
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
      vant.showToast("用户名用 3 至 15 个汉字、英文字母、数字或下划线");
      return;
    }
    var problem = passwordProblem(password);
    if (problem) {
      vant.showToast(problem);
      return;
    }
    if (this.authTabMode === "register" && !name) {
      vant.showToast("请填写厨房昵称");
      return;
    }
    var phone = contactNumber(this.authForm.phone);
    if (this.authTabMode === "register" && !phone) {
      vant.showToast(CONTACT_NUMBER.invalid);
      return;
    }
    if (navigator.onLine === false) {
      vant.showToast("当前离线，联网后即可登录");
      return;
    }
    this.authBusy = true;
    var registered = false;
    var contactSaved = true;
    try {
      var body = { username: username, password: password, nickname: name };
      if (this.authTabMode === "register") {
        body.phone = phone;
        contactSaved = await registerUsername(body);
        registered = true;
      }
      var info = await cloud.login(body);
      this.useAccount(info);
      if (!contactSaved) {
        this.securityPanel = "phone";
        this.contactDraft = phone;
        vant.showToast("注册成功，请再保存一次联系手机号");
        return;
      }
      this.handleCloseProfileSettings();
      vant.showToast("欢迎，" + info.nickname);
    } catch (error) {
      var message = error.message || "登录失败，请稍后重试";
      if (registered) {
        this.authTabMode = "login";
        message = "注册成功，请输入密码登录";
      }
      vant.showToast(message);
    } finally {
      this.authForm.password = "";
      if (registered) {
        this.authForm.phone = "";
      }
      this.authBusy = false;
    }
  }

  /* 昵称和签名由登录服务保存，其他设置走独立的同步开关 */
  async function saveOnlineProfile(next) {
    if (this.offlineKitchenOpen) {
      throw new Error("修改昵称或签名需要联网");
    }
    var details = { nickname: next.nickname, bio: next.bio };
    try {
      await cloud.save(details);
    } catch (error) {
      if (error.status === 401) {
        showGuest.call(this);
        throw new Error("登录已过期，请重新登录");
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
      showGuest.call(this);
      this.authTabMode = "login";
      vant.showToast("已退出登录");
    } catch (error) {
      vant.showToast(error.message);
    } finally {
      this.authBusy = false;
    }
  }

  /* 离开设置页时释放未提交的密码 */
  function clearPassword() {
    this.authForm.phone = "";
    this.authForm.password = "";
  }

  return {
    data: createAccountState,
    mounted: mountAccount,
    beforeUnmount: unmountAccount,
    watch: { profileSubPage: clearPassword, authTabMode: clearPassword },
    methods: {
      useCloudCreation: useCloudCreation,
      useAccount: useAccount,
      restoreAccount: restoreAccount,
      requestKitchenSync: requestKitchenSync,
      reconnectAccount: reconnectAccount,
      openAccountSettings: openAccountSettings,
      saveOnlineProfile: saveOnlineProfile,
      handleSubmitAuthForm: submitAuthForm,
      handleLogoutAccount: logoutAccount
    }
  };
}
