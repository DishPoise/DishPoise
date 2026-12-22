/* 组装个人资料和账号设置的 Vue 配置，供主页面组合使用 */
function createProfileView() {
  var originalProfile = null;
  var askingToLeave = false;
  var headings = {
    menu: "设置", settings: "个人资料与厨房", account: "账号与数据",
    sync: "厨房云同步", journal: "下厨记录"
  };
  /* 初次打开时创建个人资料和账号设置的页面状态 */
  function createProfileState() {
    return {
      profileLimits: PROFILE_LIMITS,
      profileSubPage: "main",
      profileContent: "main",
      profileDraft: clonePlainData(DEFAULT_ACCOUNT_STATE),
      profileAvatarThemes: PROFILE_AVATAR_THEMES,
      profileGenderOptions: PROFILE_GENDER_OPTIONS,
      profileAgeGroupOptions: PROFILE_AGE_GROUP_OPTIONS,
      profileHouseholdOptions: PROFILE_HOUSEHOLD_OPTIONS,
      profileSkillOptions: PROFILE_SKILL_OPTIONS,
      profileDietaryGoalOptions: PROFILE_DIETARY_GOAL_OPTIONS,
      readingAvatar: false,
      savingProfile: false,
      authTabMode: "login",
      authForm: {
        username: "",
        nickname: "",
        phone: "",
        password: ""
      }
    };
  }

  /*
   * 计算顶部导航栏用户胶囊显示文案
   */
  function computeAccountTopLabel() {
    if (this.accountState.isLoggedIn) {
      return markdownText(this.accountState.nickname) || this.accountState.username;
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
    var name = markdownText(this.accountState.nickname) || "饭";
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
      savedCount: this.availableSavedCount,
      customRecipeCount: this.customRecipeCount,
      cookHistoryCount: this.cookHistory.length
    };
    var payload = buildUserStatsProfilePayload(
      this.profileDraft,
      this.userTasteProfile,
      summaryCounts
    );
    if (!payload.enabled) {
      return [];
    }
    var tags = [];
    tags.push("地区：" + this.draftRegionText);
    tags.push("性别：" + findProfileOptionLabel(PROFILE_GENDER_OPTIONS, payload.gender, "保密"));
    tags.push("年龄：" + findProfileOptionLabel(PROFILE_AGE_GROUP_OPTIONS, payload.ageGroup, "不填写"));
    tags.push("餐桌：" + findProfileOptionLabel(PROFILE_HOUSEHOLD_OPTIONS, payload.householdType, "二人世界"));
    tags.push("厨艺：" + findProfileOptionLabel(PROFILE_SKILL_OPTIONS, payload.cookingSkillLevel, "厨房新手"));
    tags.push("目标：" + findProfileOptionLabel(PROFILE_DIETARY_GOAL_OPTIONS, payload.dietaryGoal, "均衡家常"));
    tags.push("默认 " + payload.defaultServings + " 人 · 预算 ¥" + payload.dailyBudgetYuan);
    return tags;
  }

  /* 只统计当前菜谱库里还找得到的收藏，不改写其他设备保存的原始编号 */
  function availableSavedCount() {
    var count = 0;
    for (var id of this.savedRecipeIds) {
      if (this.dishIndex[id]) {
        count = count + 1;
      }
    }
    return count;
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
    if (document.scrollingElement) {
      document.scrollingElement.scrollTop = 0;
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

  /* 进入不同功能时从弹窗顶部显示，保留主页面的阅读位置 */
  function openProfilePanel(name) {
    this.activeTab = "profile";
    if (name === "settings") {
      originalProfile = clonePlainData(this.accountState);
      this.profileDraft = clonePlainData(originalProfile);
      this.selectedRegionProvinceName = originalProfile.regionProvince;
      this.showInlineRegionPicker = false;
      this.regionSearchQuery = "";
    }
    this.profileContent = name;
    this.profileSubPage = name;
    this.$nextTick(this.scrollPanelTop);
  }

  /* 长表单和下厨记录共用一个可滚动区域 */
  function scrollPanelTop() {
    if (this.$refs.profilePanelBody) {
      this.$refs.profilePanelBody.scrollTop = 0;
    }
  }

  /* 标题跟随当前弹窗的内容 */
  function panelHeading() {
    if (this.profileContent === "feedback") {
      return this.feedbackTitle;
    }
    return headings[this.profileContent] || "";
  }

  /* 记录和设置主页可以直接关闭，其他页面支持返回上一层 */
  function showSettingsBack() {
    return ["settings", "account", "sync", "feedback"].includes(this.profileContent);
  }

  /* 手机返回键与弹窗返回键采用相同的层级 */
  async function backProfilePanel() {
    if (this.showSettingsBack) {
      if (!await mayLeaveProfile.call(this)) {
        return;
      }
      this.openProfilePanel("menu");
    } else {
      this.handleCloseProfileSettings();
    }
  }

  /* 从名片的数字直达相应的个人清单 */
  function showPersonalRecipes(filter) {
    this.handleResetHomeFilters();
    this.homePersonalFilter = filter;
    this.activeTab = "home";
  }

  /* 应用更新有自己的弹窗，打开前收起设置 */
  function openUpdatesFromSettings() {
    this.handleCloseProfileSettings();
    this.openUpdatePage();
  }

  /* 从齿轮或地区入口打开资料表单 */
  function methodOpenProfileSettings() {
    this.openProfilePanel("settings");
  }

  /* 资料只在点保存时提交，关闭和返回都先询问是否丢弃草稿 */
  async function mayLeaveProfile() {
    if (this.savingProfile || askingToLeave) {
      return false;
    }
    if (this.profileSubPage !== "settings" || sameKitchenValue(originalProfile, this.profileDraft)) {
      return true;
    }
    askingToLeave = true;
    var draft = this.profileDraft;
    try {
      await vant.showConfirmDialog({
        title: "个人设置还没保存", message: "退出后会丢弃这次修改",
        confirmButtonText: "放弃修改", cancelButtonText: "继续编辑"
      });
      return draft === this.profileDraft;
    } catch (cancelled) {
      return false;
    } finally {
      askingToLeave = false;
    }
  }

  /* 保留当前布局直到抽屉滑出 */
  async function methodCloseProfileSettings() {
    if (await mayLeaveProfile.call(this)) {
      this.profileSubPage = "main";
    }
  }

  /* 滑出屏幕后再移除表单，快速重开时保留新页面 */
  function releaseProfileContent() {
    if (this.profileSubPage === "main") {
      originalProfile = null;
      this.profileContent = "main";
    }
  }

  /* 登录后头像可能稍晚到达，同时更新未编辑的草稿，避免误判成主动修改 */
  function receiveAvatar(photo) {
    this.accountState.avatarPhoto = photo;
    if (originalProfile && originalProfile.username === this.accountState.username) {
      if (this.profileDraft.avatarPhoto === originalProfile.avatarPhoto) {
        this.profileDraft.avatarPhoto = photo;
      }
      originalProfile.avatarPhoto = photo;
    }
  }

  /* 表单选项和输入框都只修改草稿 */
  function methodSelectProfileOption(fieldKey, fieldValue) {
    this.profileDraft[fieldKey] = fieldValue;
  }

  /* 仅合并用户改动的字段，保留编辑过程中另一个设备同步来的其他设置 */
  async function methodSaveProfileSettings() {
    if (this.readingAvatar || this.savingProfile || this.authBusy || this.locatingRegion || !originalProfile) {
      return;
    }
    if (this.accountState.username !== originalProfile.username) {
      vant.showToast("账号已切换，请重新打开设置");
      return;
    }
    this.savingProfile = true;
    try {
      var draft = this.profileDraft;
      draft.nickname = draft.nickname.trim().slice(0, PROFILE_LIMITS.nickname) || "厨房体验官";
      draft.bio = draft.bio.trim().slice(0, PROFILE_LIMITS.biography);
      var next = clonePlainData(this.accountState);
      for (var field of Object.keys(draft)) {
        if (draft[field] !== originalProfile[field]) {
          next[field] = draft[field];
        }
      }
      var changedName = next.nickname !== this.accountState.nickname || next.bio !== this.accountState.bio;
      if (next.isLoggedIn && changedName) {
        await this.saveOnlineProfile(next);
        if (next.username !== this.accountState.username) {
          return;
        }
      }
      if (next.isLoggedIn && next.avatarPhoto !== this.accountState.avatarPhoto) {
        await this.saveAvatar(next.avatarPhoto);
      }
      if (!saveUserAccountState(next)) {
        throw new Error("本机设置保存失败，请检查可用空间");
      }
      if (next.defaultServings !== this.accountState.defaultServings) {
        this.currentServings = next.defaultServings;
      }
      this.accountState = next;
      this.profileSubPage = "main";
      vant.showToast("个人设置已保存");
    } catch (error) {
      vant.showToast(error.message || "保存失败，请重试");
    } finally {
      this.savingProfile = false;
    }
  }

  /*
   * 恢复默认设置，同时保留账号用户名和登录态
   */
  function methodResetProfileSettings() {
    var page = this;

    /* 恢复偏好时保留当前登录信息 */
    function confirmResetProfile() {
      var keepLogin = page.accountState.isLoggedIn;
      var keepUsername = page.accountState.username;
      var fresh = clonePlainData(DEFAULT_ACCOUNT_STATE);
      fresh.isLoggedIn = keepLogin;
      fresh.username = keepUsername;
      if (keepLogin) {
        fresh.nickname = page.accountState.nickname;
        fresh.bio = page.accountState.bio;
        fresh.avatarPhoto = page.accountState.avatarPhoto;
      }
      fresh.allowAnonymousStats = page.accountState.allowAnonymousStats;
      if (!saveUserAccountState(fresh)) {
        vant.showToast("重置未保存，请检查可用空间");
        return;
      }
      page.accountState = fresh;
      page.currentServings = fresh.defaultServings;
      page.selectedRegionProvinceName = fresh.regionProvince;
      vant.showToast("个人设置已恢复默认");
    }
    confirmChange("重置个人设置", "地区、家庭资料和厨房设置将恢复默认值，保留账号资料和口味偏好", "确认重置", confirmResetProfile);
  }

  /* 让系统密码管理器区分注册时的新密码和登录时的已有密码 */
  function passwordAutocomplete() {
    if (this.authTabMode === "register") {
      return "new-password";
    }
    return "current-password";
  }

  return {
    data: createProfileState,
    watch: {
      activeTab: resetProfilePage
    },
    computed: {
      panelHeading: panelHeading,
      showSettingsBack: showSettingsBack,
      accountTopLabel: computeAccountTopLabel,
      accountAvatarChar: computeAccountAvatarChar,
      accountAvatarStyle: computeAccountAvatarStyle,
      profileStatsSummaryTags: computeProfileStatsSummaryTags,
      customRecipeCount: computeCustomRecipeCount,
      availableSavedCount: availableSavedCount,
      passwordAutocomplete: passwordAutocomplete,
      authSubmitButtonText: computeAuthSubmitButtonText
    },
    methods: {
      receiveAvatar: receiveAvatar,
      chooseAvatar: chooseAvatar,
      handleOpenProfilePage: methodOpenProfilePage,
      openProfilePanel: openProfilePanel,
      scrollPanelTop: scrollPanelTop,
      backProfilePanel: backProfilePanel,
      showPersonalRecipes: showPersonalRecipes,
      openUpdatesFromSettings: openUpdatesFromSettings,
      handleOpenProfileSettings: methodOpenProfileSettings,
      handleCloseProfileSettings: methodCloseProfileSettings,
      releaseProfileContent: releaseProfileContent,
      handleSelectProfileOption: methodSelectProfileOption,
      handleSaveProfileSettings: methodSaveProfileSettings,
      handleResetProfileSettings: methodResetProfileSettings
    }
  };
}
