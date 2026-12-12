/* 组装个人资料和账号设置的 Vue 配置，供主页面组合使用 */
function createProfileView() {
  /* 初次打开时创建个人资料和账号设置的页面状态 */
  function createProfileState() {
    return {
      profileLimits: PROFILE_LIMITS,
      profileSubPage: "main",
      profileAvatarThemes: PROFILE_AVATAR_THEMES,
      profileGenderOptions: PROFILE_GENDER_OPTIONS,
      profileAgeGroupOptions: PROFILE_AGE_GROUP_OPTIONS,
      profileHouseholdOptions: PROFILE_HOUSEHOLD_OPTIONS,
      profileSkillOptions: PROFILE_SKILL_OPTIONS,
      profileDietaryGoalOptions: PROFILE_DIETARY_GOAL_OPTIONS,
      authTabMode: "login",
      authForm: {
        phone: "",
        nickname: "",
        password: ""
      }
    };
  }

  /*
   * 计算顶部导航栏用户胶囊显示文案
   */
  function computeAccountTopLabel() {
    if (this.accountState.isLoggedIn) {
      return this.accountState.nickname;
    }
    if (this.accountState.regionCity) {
      return this.accountState.regionCity.replace("市", "");
    }
    return "我的";
  }

  /*
   * 计算账号头像首字
   */
  function computeAccountAvatarChar() {
    var name = String(this.accountState.nickname || "饭");
    return name.charAt(0);
  }

  /*
   * 计算个人头像圈的暖调背景、边框与文字配色
   */
  function computeAccountAvatarStyle() {
    var currentColor = this.accountState.avatarColor || "terracotta";
    var index = 0;
    for (index = 0; index < PROFILE_AVATAR_THEMES.length; index = index + 1) {
      var theme = PROFILE_AVATAR_THEMES[index];
      if (theme.id === currentColor) {
        return {
          backgroundColor: theme.bgColor,
          borderColor: theme.borderColor,
          color: theme.textColor
        };
      }
    }
    return {
      backgroundColor: PROFILE_AVATAR_THEMES[0].bgColor,
      borderColor: PROFILE_AVATAR_THEMES[0].borderColor,
      color: PROFILE_AVATAR_THEMES[0].textColor
    };
  }

  /*
   * 生成供界面实时预览的脱敏统计画像标签列表
   */
  function computeProfileStatsSummaryTags() {
    var summaryCounts = {
      savedCount: this.savedRecipeIds.length,
      customRecipeCount: this.customRecipeCount,
      cookHistoryCount: this.cookHistory.length
    };
    var payload = buildUserStatsProfilePayload(
      this.accountState,
      this.userTasteProfile,
      summaryCounts
    );
    if (!payload.enabled) {
      return [];
    }
    var tags = [];
    tags.push("地区：" + this.accountRegionDisplayText);
    tags.push("性别：" + findProfileOptionLabel(PROFILE_GENDER_OPTIONS, payload.gender, "保密"));
    tags.push("年龄：" + findProfileOptionLabel(PROFILE_AGE_GROUP_OPTIONS, payload.ageGroup, "不填写"));
    tags.push("餐桌：" + findProfileOptionLabel(PROFILE_HOUSEHOLD_OPTIONS, payload.householdType, "二人世界"));
    tags.push("厨艺：" + findProfileOptionLabel(PROFILE_SKILL_OPTIONS, payload.cookingSkillLevel, "厨房新手"));
    tags.push("目标：" + findProfileOptionLabel(PROFILE_DIETARY_GOAL_OPTIONS, payload.dietaryGoal, "均衡家常"));
    tags.push("默认 " + payload.defaultServings + " 人 · 预算 ¥" + payload.dailyBudgetYuan);
    return tags;
  }

  /*
   * 计算自建私房菜数量
   */
  function computeCustomRecipeCount() {
    var count = 0;
    var index = 0;
    for (index = 0; index < this.recipes.length; index = index + 1) {
      if (this.recipes[index].isCustom) {
        count = count + 1;
      }
    }
    return count;
  }

  /*
   * 计算登录或注册提交按钮文案
   */
  function computeAuthSubmitButtonText() {
    if (this.authTabMode === "register") {
      return "完成注册并登录";
    }
    return "立即登录";
  }

  /* 切换子页面后从顶部开始阅读 */
  function scrollProfileToTop() {
    var container = document.querySelector(".page-scroll-area");
    if (container) {
      container.scrollTop = 0;
    }
  }

  /* 离开个人页后，下次进入时回到主页 */
  function resetProfilePage(nextTab) {
    if (nextTab !== "profile") {
      this.profileSubPage = "main";
    }
  }

  /*
   * 跳转到「我的」主页（合并个人名片与口味画像）并滚动到顶部
   */
  function methodOpenProfilePage() {
    this.activeTab = "profile";
    this.profileSubPage = "main";
    scrollProfileToTop();
  }

  /*
   * 在设置子页中再次点击底部「我的」标签时回到「我的」主页
   */
  function methodClickProfileTab() {
    if (this.activeTab === "profile" && this.profileSubPage === "settings") {
      this.handleCloseProfileSettings();
    }
  }

  /*
   * 点击设置齿轮图标进入独立全屏「个人信息设置」子页
   */
  function methodOpenProfileSettings() {
    this.activeTab = "profile";
    this.profileSubPage = "settings";
    scrollProfileToTop();
  }

  /*
   * 从个人信息设置子页返回「我的」主页
   */
  function methodCloseProfileSettings() {
    this.profileSubPage = "main";
    scrollProfileToTop();
  }

  /*
   * 点选单个画像维度或头像色板选项并立即保存
   * 参数 fieldKey 为 accountState 字段名，fieldValue 为选中值
   */
  function methodSelectProfileOption(fieldKey, fieldValue) {
    this.accountState[fieldKey] = fieldValue;
    saveUserAccountState(this.accountState);
  }

  /*
   * 校验并显式保存个人基础信息与默认厨房设置
   */
  function methodSaveProfileSettings() {
    var cleanNick = String(this.accountState.nickname || "").trim();
    if (cleanNick.length === 0) {
      cleanNick = "厨房体验官";
    }
    this.accountState.nickname = cleanNick.slice(0, PROFILE_LIMITS.nickname);
    var biography = String(this.accountState.bio || "").trim();
    this.accountState.bio = biography.slice(0, PROFILE_LIMITS.biography);
    this.currentServings = this.accountState.defaultServings;

    var nowDate = new Date();
    var hoursText = String(nowDate.getHours());
    if (hoursText.length < 2) {
      hoursText = "0" + hoursText;
    }
    var minsText = String(nowDate.getMinutes());
    if (minsText.length < 2) {
      minsText = "0" + minsText;
    }
    this.accountState.updatedAtText = hoursText + ":" + minsText + " 已保存";
    saveUserAccountState(this.accountState);
    vant.showToast("个人设置已保存");
  }

  /*
   * 重置个人设置字段为默认值（保留账号手机号和登录态）
   */
  function methodResetProfileSettings() {
    var page = this;

    /* 恢复偏好时保留当前登录信息 */
    function confirmResetProfile() {
      var keepLogin = page.accountState.isLoggedIn;
      var keepPhone = page.accountState.phone;
      var fresh = clonePlainData(DEFAULT_ACCOUNT_STATE);
      fresh.isLoggedIn = keepLogin;
      fresh.phone = keepPhone;
      page.accountState = fresh;
      page.currentServings = fresh.defaultServings;
      page.selectedRegionProvinceName = fresh.regionProvince;
      page.regionLocateMessage = "";
      saveUserAccountState(fresh);
      vant.showToast("个人设置已恢复默认");
    }
    confirmChange("重置个人设置", "将昵称、地区和统计偏好恢复为默认设置，是否继续？", "确认重置", confirmResetProfile);
  }

  /*
   * 提交登录或注册表单并本地持久化
   */
  function methodSubmitAuthForm() {
    var cleanPhone = String(this.authForm.phone || "").trim();
    var cleanPass = String(this.authForm.password || "").trim();
    if (cleanPhone.length < PROFILE_LIMITS.minPhoneLength) {
      vant.showToast("请输入有效的手机号");
      return;
    }
    if (cleanPass.length < PROFILE_LIMITS.minPasswordLength) {
      vant.showToast("密码至少需要 " + PROFILE_LIMITS.minPasswordLength + " 位");
      return;
    }

    var finalNickname = String(this.authForm.nickname || "").trim();
    if (this.authTabMode === "register" && finalNickname.length === 0) {
      vant.showToast("请填写一个厨房昵称");
      return;
    }
    if (finalNickname.length === 0) {
      finalNickname = "饭友" + cleanPhone.slice(-4);
    }

    this.accountState.isLoggedIn = true;
    this.accountState.phone = cleanPhone;
    this.accountState.nickname = finalNickname;
    saveUserAccountState(this.accountState);
    this.authForm.password = "";
    vant.showToast("欢迎回来，" + finalNickname);
  }

  /*
   * 一键登录演示账号
   */
  function methodQuickDemoLogin() {
    this.accountState.isLoggedIn = true;
    this.accountState.phone = "138****2026";
    this.accountState.nickname = "小灶掌勺";
    saveUserAccountState(this.accountState);
    vant.showToast("已登录演示账号「小灶掌勺」");
  }

  /*
   * 修改默认人数或每日预算时立即同步并保存
   */
  function methodUpdateAccountSettings() {
    this.currentServings = this.accountState.defaultServings;
    saveUserAccountState(this.accountState);
  }

  /*
   * 退出当前账号登录状态
   */
  function methodLogoutAccount() {
    this.accountState.isLoggedIn = false;
    saveUserAccountState(this.accountState);
    vant.showToast("已退出登录");
  }

  return {
    data: createProfileState,
    watch: {
      activeTab: resetProfilePage
    },
    computed: {
      accountTopLabel: computeAccountTopLabel,
      accountAvatarChar: computeAccountAvatarChar,
      accountAvatarStyle: computeAccountAvatarStyle,
      profileStatsSummaryTags: computeProfileStatsSummaryTags,
      customRecipeCount: computeCustomRecipeCount,
      authSubmitButtonText: computeAuthSubmitButtonText
    },
    methods: {
      handleOpenProfilePage: methodOpenProfilePage,
      handleClickProfileTab: methodClickProfileTab,
      handleOpenProfileSettings: methodOpenProfileSettings,
      handleCloseProfileSettings: methodCloseProfileSettings,
      handleSelectProfileOption: methodSelectProfileOption,
      handleSaveProfileSettings: methodSaveProfileSettings,
      handleResetProfileSettings: methodResetProfileSettings,
      handleSubmitAuthForm: methodSubmitAuthForm,
      handleQuickDemoLogin: methodQuickDemoLogin,
      handleUpdateAccountSettings: methodUpdateAccountSettings,
      handleLogoutAccount: methodLogoutAccount
    }
  };
}
