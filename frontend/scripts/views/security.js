/* 账号页只在编辑期间保留输入，退出或切换账号会清空号码和密码 */
function createSecurityView() {
  var api = null;
  var owner = "";

  /* 用户名、昵称与密码分开管理，避免把登录凭据写进个人资料 */
  function initialState() {
    return {
      phoneTail: "",
      contactDraft: "",
      currentPassword: "",
      newPassword: "",
      repeatPassword: "",
      securityPanel: "",
      detailStatus: "idle"
    };
  }

  /* 离开当前编辑区后丢弃敏感输入 */
  function resetSecurity() {
    this.securityPanel = "";
    this.currentPassword = "";
    this.newPassword = "";
    this.repeatPassword = "";
    this.contactDraft = "";
  }

  /* 一次只展开一个表单，点同一行即可收起 */
  function openSecurity(panel) {
    if (this.authBusy) {
      return;
    }
    var closing = panel === this.securityPanel;
    this.resetSecurity();
    if (!closing) {
      this.securityPanel = panel;
    }
  }

  /* 新会话独立读取头像，网络故障不阻断厨房和菜谱 */
  async function loadDetails() {
    if (!owner || !api || this.detailStatus === "loading") {
      return;
    }
    var expected = owner;
    this.detailStatus = "loading";
    try {
      var details = await api.read(expected);
      if (owner === expected) {
        this.phoneTail = details.tail;
        this.receiveAvatar(details.photo);
        this.detailStatus = "ready";
      }
    } catch (error) {
      if (owner === expected) {
        this.detailStatus = "failed";
      }
    }
  }

  /* 更换账号或退出时，取消旧请求对新页面的影响 */
  function connectDetails(service, id) {
    this.resetSecurity();
    this.phoneTail = "";
    this.detailStatus = "idle";
    api = service;
    owner = id;
    if (id) {
      this.accountState.avatarPhoto = "";
      this.loadDetails();
    }
  }

  /* 个人设置确认保存后才上传缩略图 */
  async function saveAvatar(photo) {
    if (!api || !owner || this.offlineKitchenOpen) {
      throw new Error("联网后再保存头像");
    }
    await api.write("avatar", photo);
  }

  /* 手机号只供联系，成功后页面只保留末四位 */
  async function saveContact() {
    var phone = contactNumber(this.contactDraft);
    if (!phone) {
      vant.showToast(CONTACT_NUMBER.invalid);
      return;
    }
    if (this.authBusy || !owner || !api) {
      return;
    }
    this.authBusy = true;
    try {
      await api.write("phone", phone);
      this.phoneTail = phone.slice(-CONTACT_NUMBER.tailLength);
      this.resetSecurity();
      vant.showToast("联系手机号已保存");
    } catch (error) {
      vant.showToast(error.message);
    } finally {
      this.authBusy = false;
    }
  }

  /* 先核对新密码两次输入是否一致，再向账号服务验证原密码 */
  async function savePassword() {
    if (this.authBusy || !owner || !api) {
      return;
    }
    if (!this.currentPassword) {
      vant.showToast("请输入当前密码");
      return;
    }
    var problem = passwordProblem(this.newPassword);
    if (problem) {
      vant.showToast(problem);
      return;
    }
    if (this.currentPassword === this.newPassword) {
      vant.showToast("新密码与当前密码相同");
      return;
    }
    if (this.newPassword !== this.repeatPassword) {
      vant.showToast("两次输入的新密码不一致");
      return;
    }
    this.authBusy = true;
    try {
      await api.changePassword(owner, this.currentPassword, this.newPassword);
      this.resetSecurity();
      vant.showToast("密码已修改");
    } catch (error) {
      this.currentPassword = "";
      vant.showToast(error.message);
    } finally {
      this.authBusy = false;
    }
  }

  return {
    data: initialState,
    watch: { profileSubPage: resetSecurity },
    methods: {
      resetSecurity: resetSecurity,
      openSecurity: openSecurity,
      connectDetails: connectDetails,
      loadDetails: loadDetails,
      saveAvatar: saveAvatar,
      saveContact: saveContact,
      savePassword: savePassword
    }
  };
}
