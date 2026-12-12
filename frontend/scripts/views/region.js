/* 组装地区选择和定位的 Vue 配置，供主页面组合使用 */
function createRegionView() {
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
    return searchChinaRegionsByKeyword(this.regionSearchQuery);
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

  /* 优先使用手机定位插件，浏览器使用自带定位功能 */
  function methodLocateUserRegion() {
    this.locatingRegion = true;
    this.regionLocateMessage = "正在请求位置权限并匹配最近城市...";
    var page = this;
    var bridge = getAndroidBridge();
    var missingMessage = "浏览器未返回有效坐标，请手动选择所在省市";
    var deniedMessage = "无法获取当前位置或定位权限被拒绝，请从下方手动选择省市";
    if (bridge && bridge.isPluginAvailable("Geolocation") && bridge.Plugins && bridge.Plugins.Geolocation) {
      missingMessage = "未能获取设备坐标，已展开手动省市选择";
      deniedMessage = "未开启设备定位权限，请手动选择所在省市";
      var plugin = bridge.Plugins.Geolocation;
      var request = plugin.getCurrentPosition(locationOptions);
      request.then(handleLocationResult, handleLocationDenied);
      return;
    }
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      var locationService = navigator.geolocation;
      if (typeof locationService.getCurrentPosition === "function") {
        locationService.getCurrentPosition(handleLocationResult, handleLocationDenied, locationOptions);
        return;
      }
    }
    this.showLocationFailure("当前环境不支持定位，请直接从下方选择所在省市");

    /* 定位结果缺少坐标时，按设备类型显示对应的提示 */
    function handleLocationResult(position) {
      page.applyPosition(position, missingMessage);
    }

    /* 用户拒绝授权或定位超时时保留手动选择入口 */
    function handleLocationDenied() {
      page.showLocationFailure(deniedMessage);
    }
  }

  return {
    data: createRegionState,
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
      applyPosition: applyPosition
    }
  };
}
