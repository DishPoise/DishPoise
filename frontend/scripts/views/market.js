/* 组装菜价和价签折算的 Vue 配置，供主页面组合使用 */
function createMarketView() {
  // 价签原文只展示开头这段，单位为字符
  var previewChars = 200;
  // 先展示常用报价，给关联菜谱留出位置
  var pricePageSize = 8;

  /* 初次打开时创建菜价和价签折算的页面状态 */
  function createMarketState() {
    var prices = readStoredJson(KITCHEN_KEYS.prices) || {};
    return {
      personalPrices: prices,
      referencePrices: MARKET_PRICES_LIST,
      scanOptions: MARKET_PRICES_LIST.concat(EXTRA_PRICE_ITEMS),
      marketPrices: mergePersonalPrices(MARKET_PRICES_LIST, prices),
      reports: MARKET_REPORTS,
      marketSearch: "",
      priceLimit: pricePageSize,
      scanSearch: "",
      scanBusy: false,
      scanText: "",
      scanHint: "",
      scanOffers: [],
      marketPricesEdited: false,
      selectedMarketIngredientId: "",
      marketCategory: "all",
      pricePageSize: pricePageSize,
      showScanPopup: false,
      scanForm: {
        activeSampleId: "",
        ingredientId: "",
        priceYuan: "",
        weightGrams: "",
        previewUrl: ""
      },
      scanTagSamples: SCAN_TAG_SAMPLES
    };
  }

  /* 页面挂载后请求最新零售周报，断网时沿用内置数据 */
  function loadMarketSnapshot() {
    this.refreshPrices();
    requestApiJson("GET", REQUEST_RULES.market, null, this.applyMarketSnapshot);
  }

  /* 替换照片或离开应用时释放浏览器保存的临时图片 */
  function releasePricePreview() {
    if (this.scanForm.previewUrl) {
      window.URL.revokeObjectURL(this.scanForm.previewUrl);
      this.scanForm.previewUrl = "";
    }
  }

  /* 城市或报价变化后重新选价，自录价始终最后覆盖 */
  function refreshPrices() {
    var preferred = preferredMarket(this.accountState);
    this.referencePrices = referenceRows(this.reports, preferred);
    this.scanOptions = this.referencePrices.concat(EXTRA_PRICE_ITEMS);
    this.marketPrices = mergePersonalPrices(this.referencePrices, this.personalPrices);
  }

  /* 网上返回的每张表单独核对，避免较旧的服务覆盖手机自带的报价 */
  function applyMarketSnapshot(snapshot) {
    if (this.marketPricesEdited || !snapshot || !snapshot.reports) {
      return;
    }
    var reports = Object.assign({}, this.reports);
    for (var key of Object.keys(reports)) {
      var incoming = snapshot.reports[key];
      if (validMarketReport(incoming, reports[key])) {
        reports[key] = incoming;
      }
    }
    this.reports = reports;
    this.refreshPrices();
  }

  /* 在报价和拍价签时都可以用菜谱中的常用别名查找食材 */
  function searchPrices(items, search, category) {
    var keyword = normalizeSearchWords(search.trim());
    var knownId = INGREDIENT_NAME_TO_ID[search.trim()];
    var matches = [];
    for (var row of items) {
      if (category !== "all" && row.category !== category) {
        continue;
      }
      var name = normalizeSearchWords(row.name);
      if (!keyword || name.includes(keyword) || row.id === knownId) {
        matches.push(row);
      }
    }
    return matches;
  }

  /* 拍照时可以先输入名称缩小选择范围 */
  function scanMatches() {
    return searchPrices(this.scanOptions, this.scanSearch, "all");
  }

  /*
   * 计算当前选中的特价食材名称
   */
  function computeSelectedMarketName() {
    if (!this.selectedMarketIngredientId) {
      return "";
    }
    var item = findMarketPriceItem(this.selectedMarketIngredientId, this.marketPrices);
    if (item) {
      return item.name;
    }
    return "";
  }

  /*
   * 计算菜价页按分类过滤后的价格条目
   */
  function computeFilteredMarketPrices() {
    return searchPrices(this.marketPrices, this.marketSearch, this.marketCategory);
  }

  /* 选中某一行不改变列表高度，保持用户的查价位置 */
  function visiblePrices() {
    return this.filteredMarketPrices.slice(0, this.priceLimit);
  }

  /* 切换分类后只显示首批结果 */
  function resetMarketList() {
    this.priceLimit = pricePageSize;
    this.selectedMarketIngredientId = "";
  }

  /* 分批追加剩余报价，最后一批提供收起入口 */
  function toggleMorePrices() {
    if (this.priceLimit >= this.filteredMarketPrices.length) {
      this.priceLimit = pricePageSize;
      this.$refs.priceTable.scrollIntoView({ block: "start" });
    } else {
      this.priceLimit = this.priceLimit + pricePageSize;
    }
  }

  /*
   * 计算菜价页底部关联推荐区标题
   */
  function computeMarketLinkedTitle() {
    if (this.selectedMarketIngredientId) {
      return "含「" + this.selectedMarketIngredientName + "」的推荐菜";
    }
    return "按参考价推荐的家常菜";
  }

  /*
   * 实时计算拍价签折算后的每斤单价
   */
  function computeScanConvertedPrice() {
    return convertTagToPricePerJin(
      Number(this.scanForm.priceYuan),
      Number(this.scanForm.weightGrams)
    );
  }

  /*
   * 点击食材切换筛选条件
   * 参数 ingredientId 为食材编号
   */
  function methodToggleMarketFilter(ingredientId) {
    if (this.selectedMarketIngredientId === ingredientId) {
      this.selectedMarketIngredientId = "";
    } else {
      this.selectedMarketIngredientId = ingredientId;
    }
  }

  /*
   * 清空选定食材筛选
   */
  function methodClearMarketFilter() {
    this.selectedMarketIngredientId = "";
  }

  /*
   * 根据涨跌方向选取文字颜色
   * 参数 changePercent 为涨跌百分比
   * 返回当前主题中的颜色
   */
  function methodGetPriceDeltaColor(changePercent) {
    if (changePercent < 0) {
      return "var(--leaf)";
    }
    if (changePercent > 0) {
      return "var(--tomato)";
    }
    return "var(--zw-ink-muted)";
  }

  /*
   * 格式化涨跌幅短文案
   * 参数 changePercent 为涨跌百分比
   * 返回显示字符串
   */
  function methodFormatPriceDeltaText(changePercent) {
    if (changePercent < 0) {
      return "降" + Math.abs(changePercent) + "%";
    }
    if (changePercent > 0) {
      return "涨" + changePercent + "%";
    }
    return "持平";
  }

  /*
   * 打开拍价签折算弹层
   */
  function methodOpenScanPopup() {
    if (!this.scanBusy) {
      this.releasePricePreview();
      this.scanText = "";
      this.scanHint = "";
      this.scanOffers = [];
      this.scanSearch = "";
      this.scanForm = { activeSampleId: "", ingredientId: "", priceYuan: "", weightGrams: "", previewUrl: "" };
    }
    this.showScanPopup = true;
  }

  /*
   * 点击预设价签样本填入标价与克重
   * 参数 sample 为样本对象
   */
  function methodPickScanSample(sample) {
    this.releasePricePreview();
    this.scanText = "";
    this.scanHint = "";
    this.scanOffers = [];
    this.scanBusy = false;
    this.scanSearch = "";
    this.scanForm.activeSampleId = sample.id;
    this.scanForm.ingredientId = sample.ingredientId;
    this.scanForm.priceYuan = sample.priceYuan;
    this.scanForm.weightGrams = sample.weightGrams;
  }

  /* 选择报价时同时切换对应的重量，缺少重量时留给用户填写 */
  function pickTagOffer(offer) {
    this.scanForm.priceYuan = offer.price;
    this.scanForm.weightGrams = offer.grams;
  }

  /*
   * 点选拍价签弹层中的对应食材芯片
   * 参数 ingredientId 为食材编号
   */
  function methodSelectScanIngredient(ingredientId) {
    this.scanForm.ingredientId = ingredientId;
  }

  /* 长列表中的选中项可能不在屏幕内，保存前在单价旁再次显示名称 */
  function scanName() {
    var selected = findMarketPriceItem(this.scanForm.ingredientId, this.scanOptions);
    if (selected) {
      return selected.name;
    }
    return "";
  }

  /*
   * 读取价签照片并生成本地预览地址
   * 参数 event 为文件选择事件
   */
  async function methodScanFileChange(event) {
    var file = event.target.files[0];
    if (!file || this.scanBusy) {
      return;
    }
    event.target.value = "";
    if (file.size > OCR_MAX_BYTES) {
      vant.showToast("图片过大，请选择小于 15 MB 的照片");
      return;
    }
    this.releasePricePreview();
    var url = window.URL.createObjectURL(file);
    this.scanForm.previewUrl = url;
    this.scanForm.activeSampleId = "";
    this.scanForm.priceYuan = "";
    this.scanForm.weightGrams = "";
    this.scanForm.ingredientId = "";
    this.scanBusy = true;
    this.scanText = "";
    this.scanHint = "";
    this.scanOffers = [];
    var page = this;

    /* 慢设备上允许用户切换手动录入，迟到的识别结果不再覆盖表单 */
    function allowManualEntry() {
      if (page.scanForm.previewUrl === url) {
        page.scanBusy = false;
        vant.showToast("识别超时，请手动填写");
      }
    }

    var timeout = window.setTimeout(allowManualEntry, OCR_TIMEOUT_MS);
    try {
      var text = await recognizeTag(url);
      if (this.scanForm.previewUrl !== url || !this.scanBusy) {
        return;
      }
      var result = parsePriceTag(text, this.scanOptions);
      this.scanText = text.slice(0, previewChars);
      this.scanHint = result.hint;
      this.scanOffers = result.offers;
      this.scanForm.priceYuan = result.price;
      this.scanForm.weightGrams = result.grams;
      this.scanSearch = "";
      this.scanForm.ingredientId = result.ingredientId;
      vant.showToast("请核对食材、价格和重量");
    } catch (error) {
      if (this.scanForm.previewUrl === url) {
        vant.showToast("无法读取照片，请手动填写");
      }
    } finally {
      window.clearTimeout(timeout);
      if (this.scanForm.previewUrl === url) {
        this.scanBusy = false;
      }
    }
  }

  /* 只清除所选食材的个人报价，恢复本期周报数据 */
  function restorePrice(id) {
    var prices = clonePlainData(this.personalPrices);
    delete prices[id];
    if (!saveExtraPart("prices", prices)) {
      vant.showToast("菜价修改未保存");
      return;
    }
    this.personalPrices = prices;
    if (this.selectedMarketIngredientId === id && !findMarketPriceItem(id, this.referencePrices)) {
      this.selectedMarketIngredientId = "";
    }
    this.marketPrices = mergePersonalPrices(this.referencePrices, this.personalPrices);
  }

  /*
   * 将折算后的每斤单价写回个人菜价表
   */
  function methodConfirmScanPrice() {
    var newPerJin = this.scanConvertedPrice;
    if (!Number.isFinite(newPerJin) || newPerJin <= 0) {
      vant.showToast("请填写有效的售价与克重");
      return;
    }

    var item = findMarketPriceItem(this.scanForm.ingredientId, this.scanOptions);
    if (!item) {
      vant.showToast("请选择对应的食材");
      return;
    }
    var prices = clonePlainData(this.personalPrices);
    prices[item.id] = { price: newPerJin, day: buildMealDays()[0].key };
    if (!saveExtraPart("prices", prices)) {
      vant.showToast("菜价修改未保存");
      return;
    }
    this.personalPrices = prices;
    this.marketPrices = mergePersonalPrices(this.referencePrices, this.personalPrices);
    this.marketPricesEdited = true;
    this.showScanPopup = false;
    vant.showToast("已更新「" + item.name + "」为 ¥" + newPerJin.toFixed(2) + "/斤");
  }

  return {
    data: createMarketState,
    mounted: loadMarketSnapshot,
    beforeUnmount: releasePricePreview,
    watch: {
      marketCategory: resetMarketList,
      marketSearch: resetMarketList,
      "accountState.regionCity": refreshPrices,
      "accountState.regionProvince": refreshPrices
    },
    computed: {
      visiblePrices: visiblePrices,
      scanMatches: scanMatches,
      scanName: scanName,
      selectedMarketIngredientName: computeSelectedMarketName,
      filteredMarketPrices: computeFilteredMarketPrices,
      marketLinkedTitle: computeMarketLinkedTitle,
      scanConvertedPrice: computeScanConvertedPrice
    },
    methods: {
      toggleMorePrices: toggleMorePrices,
      refreshPrices: refreshPrices,
      handleToggleMarketFilter: methodToggleMarketFilter,
      handleClearMarketFilter: methodClearMarketFilter,
      getPriceDeltaColor: methodGetPriceDeltaColor,
      formatPriceDeltaText: methodFormatPriceDeltaText,
      restorePrice: restorePrice,
      handleOpenScanPopup: methodOpenScanPopup,
      handlePickScanSample: methodPickScanSample,
      pickTagOffer: pickTagOffer,
      handleSelectScanIngredient: methodSelectScanIngredient,
      handleScanFileChange: methodScanFileChange,
      handleConfirmScanPrice: methodConfirmScanPrice,
      applyMarketSnapshot: applyMarketSnapshot,
      releasePricePreview: releasePricePreview
    }
  };
}
