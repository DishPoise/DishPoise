/* 组装地区选择和定位的 Vue 配置，供主页面组合使用 */
function createRegionView() {
  var locationRevision = 0;
  var locationOptions = {
    enableHighAccuracy: false,
    timeout: 8000,
    maximumAge: 300000
  };

  /* 初次打开时创建地区选择和定位的页面状态 */
  function createRegionState() {
    return {
      showInlineRegionPicker: false,
      regionSearchQuery: "",
      locatingRegion: false,
      regionLocateMessage: "",
      chinaRegions: CHINA_REGIONS_LIST
    };
  }

  /*
   * 计算个人所在地区组合文案，直辖市不重复展示省名
   */
  function computeAccountRegionDisplayText() {
    var province = String(this.accountState.regionProvince || DEFAULT_ACCOUNT_STATE.regionProvince).trim();
    var city = String(this.accountState.regionCity || "").trim();
    if (city.length === 0 || province === city) {
      return province;
    }
    return province + " · " + city;
  }

  /*
   * 计算地区来源角标文案
   */
  function computeAccountRegionSourceLabel() {
    if (this.accountState.regionSource === "gps") {
      return "定位获取";
    }
    if (this.accountState.regionSource === "manual") {
      return "手动设置";
    }
    return "默认地区";
  }

  /*
   * 获取当前选定省份下的城市列表
   */
  function computeActiveRegionCities() {
    var province = findChinaProvinceByName(this.selectedRegionProvinceName);
    return province.cities;
  }

  /*
   * 按搜索关键词筛选匹配的省市列表
   */
  function computeFilteredRegionResults() {
    return searchChinaRegionsByKeyword(markdownText(this.regionSearchQuery));
  }

  /*
   * 从菜价页点击切换地区或个人名片地区胶囊时进入设置子页并展开省市选择
   */
  function methodOpenRegionSetting() {
    this.handleOpenProfileSettings();
    this.showInlineRegionPicker = true;
    this.selectedRegionProvinceName = this.accountState.regionProvince || DEFAULT_ACCOUNT_STATE.regionProvince;
  }

  /*
   * 展开或收起页面内嵌的省市选择器
   */
  function methodToggleRegionPicker() {
    this.showInlineRegionPicker = !this.showInlineRegionPicker;
    if (this.showInlineRegionPicker) {
      this.selectedRegionProvinceName = this.accountState.regionProvince || DEFAULT_ACCOUNT_STATE.regionProvince;
    }
  }

  /*
   * 选择省份，若直辖市仅含一个城市则直接完成地区设置
   * 参数 provinceName 为选中的省份全称
   */
  function methodSelectRegionProvince(provinceName) {
    this.selectedRegionProvinceName = provinceName;
    var province = findChinaProvinceByName(provinceName);
    if (province && Array.isArray(province.cities) && province.cities.length === 1) {
      this.handleSelectRegionCity(province.province, province.cities[0]);
    }
  }

  /*
   * 应用手动选中的城市并保存所在地区
   * 参数 provinceName 为省份名称，cityObj 为城市对象
   */
  function methodSelectRegionCity(provinceName, cityObj) {
    if (!cityObj) {
      return;
    }
    this.stopLocating();
    this.accountState.regionProvince = provinceName;
    this.accountState.regionCity = cityObj.name;
    this.accountState.regionCode = cityObj.code;
    this.accountState.regionSource = "manual";
    this.showInlineRegionPicker = false;
    this.regionSearchQuery = "";
    this.regionLocateMessage = "";
    saveUserAccountState(this.accountState);
    vant.showToast("已切换地区：" + cityObj.name);
  }

  /* 根据选择器的展开状态提示下一步操作 */
  function computeRegionPickerLabel() {
    if (this.showInlineRegionPicker) {
      return "收起省市选择";
    }
    return "手动选择省市";
  }

  /* 直辖市只显示一次地名，其他城市加上省份简称 */
  function formatRegionResult(item) {
    if (item.city === item.province) {
      return item.city;
    }
    return item.shortProvince + "·" + item.city;
  }

  /* 定位失败时展开省市列表并说明原因 */
  function showLocationFailure(message) {
    this.locatingRegion = false;
    this.showInlineRegionPicker = true;
    this.regionLocateMessage = message;
    vant.showToast("请从下方手动选择所在省市");
  }

  /* 浏览器和手机都返回经纬度，用同一套逻辑填入最近的城市 */
  function applyPosition(position, missingCoordinatesMessage) {
    if (!position || !position.coords) {
      this.showLocationFailure(missingCoordinatesMessage);
      return;
    }
    var coordinates = position.coords;
    if (!Number.isFinite(coordinates.latitude) || !Number.isFinite(coordinates.longitude)) {
      this.showLocationFailure(missingCoordinatesMessage);
      return;
    }
    var matched = findNearestChinaRegion(coordinates.latitude, coordinates.longitude);
    this.accountState.regionProvince = matched.province;
    this.accountState.regionCity = matched.city;
    this.accountState.regionCode = matched.code;
    this.accountState.regionSource = "gps";
    this.selectedRegionProvinceName = matched.province;
    this.locatingRegion = false;
    this.showInlineRegionPicker = false;
    this.regionLocateMessage = "已根据定位匹配到：" + matched.city;
    saveUserAccountState(this.accountState);
    vant.showToast("已定位到 " + matched.city);
  }

  /* 只有定位服务关闭或系统已停止弹出权限框时，才需要去设置 */
  async function locateOnAndroid(plugin) {
    try {
      return await plugin.locate();
    } catch (error) {
      if (error.code === "DENIED") {
        await vant.showConfirmDialog({
          title: "使用大致位置",
          message: "允许定位后可以自动选中附近城市，也可以自己选",
          confirmButtonText: "重新申请",
          cancelButtonText: "手动选择"
        });
        return plugin.locate();
      }
      if (error.code !== "APP_SETTINGS" && error.code !== "LOCATION_SETTINGS") {
        throw error;
      }
      var message = "定位需要手机的位置服务，是否现在打开？";
      if (error.code === "APP_SETTINGS") {
        message = "请在应用权限中允许使用大致位置，以便匹配当前城市";
      }
      await vant.showConfirmDialog({
        title: "开启定位",
        message: message,
        confirmButtonText: "去设置",
        cancelButtonText: "手动选择"
      });
      return plugin.openSettings();
    }
  }

  /* 浏览器首次定位会询问网站权限，拒绝后可从地址栏重新开启 */
  function browserPosition(resolve, reject) {
    if (!navigator.geolocation) {
      reject(new Error("当前浏览器不支持定位，请手动选择省市"));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, locationOptions);
  }

  /* 每次点击定位只发起一个请求，手选城市或离开设置后丢弃迟到的结果 */
  async function methodLocateUserRegion() {
    if (this.locatingRegion) {
      return;
    }
    this.locatingRegion = true;
    this.regionLocateMessage = "正在请求位置权限并匹配最近城市…";
    locationRevision = locationRevision + 1;
    var request = locationRevision;
    var bridge = getAndroidBridge();
    try {
      var position = null;
      if (bridge && bridge.isPluginAvailable("CityLocation")) {
        position = await locateOnAndroid(bridge.Plugins.CityLocation);
      } else {
        position = await new Promise(browserPosition);
      }
      if (request === locationRevision) {
        this.applyPosition(position, "未获取到有效位置，请手动选择城市");
      }
    } catch (error) {
      if (request !== locationRevision) {
        return;
      }
      var reason = "可以从下方手动选择城市";
      if (error && error.code === 1) {
        reason = "请在地址栏的网站设置中允许定位后重试";
      } else if (error && error.code === 3) {
        reason = "定位超时，请重试或手动选择城市";
      } else if (bridge && error && error.message) {
        reason = error.message;
      }
      this.showLocationFailure(reason);
    }
  }

  /* 手选和离开设置时清除本次定位的等待状态 */
  function stopLocating() {
    locationRevision = locationRevision + 1;
    this.locatingRegion = false;
    this.regionLocateMessage = "";
  }

  /* 保存或返回后，前一页的定位状态随之结束 */
  function regionPageChanged(page) {
    if (page !== "settings") {
      this.stopLocating();
    }
  }

  return {
    data: createRegionState,
    watch: { profileSubPage: regionPageChanged },
    computed: {
      accountRegionDisplayText: computeAccountRegionDisplayText,
      accountRegionSourceLabel: computeAccountRegionSourceLabel,
      activeRegionCities: computeActiveRegionCities,
      filteredRegionResults: computeFilteredRegionResults,
      regionPickerLabel: computeRegionPickerLabel
    },
    methods: {
      handleOpenRegionSetting: methodOpenRegionSetting,
      handleToggleRegionPicker: methodToggleRegionPicker,
      handleSelectRegionProvince: methodSelectRegionProvince,
      handleSelectRegionCity: methodSelectRegionCity,
      handleLocateUserRegion: methodLocateUserRegion,
      formatRegionResult: formatRegionResult,
      showLocationFailure: showLocationFailure,
      stopLocating: stopLocating,
      applyPosition: applyPosition
    }
  };
}
