/* 组装菜价和价签折算的 Vue 配置，供主页面组合使用 */
function createMarketView() {
  /* 初次打开时创建菜价和价签折算的页面状态 */
  function createMarketState() {
    var prices = readStoredJson(KITCHEN_KEYS.prices) || {};
    return {
      personalPrices: prices,
      referencePrices: MARKET_PRICES_LIST,
      scanOptions: MARKET_PRICES_LIST.concat(EXTRA_PRICE_ITEMS),
      marketPrices: mergePersonalPrices(MARKET_PRICES_LIST, prices),
      marketUrl: MARKET_SOURCE_URL,
      scanBusy: false,
      scanMessage: "",
      scanText: "",
      marketPriceDate: MARKET_PRICES_DATE,
      marketPricesEdited: false,
      selectedMarketIngredientId: "",
      marketCategory: "all",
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
    requestApiJson("GET", API_CONFIG.marketPath, null, this.applyMarketSnapshot);
  }

  /* 替换照片或离开应用时释放浏览器保存的临时图片 */
  function releasePricePreview() {
    if (this.scanForm.previewUrl) {
      window.URL.revokeObjectURL(this.scanForm.previewUrl);
      this.scanForm.previewUrl = "";
    }
  }

  /* 用接口返回的基准价更新页面，保留等待期间用户录入的价格 */
  function applyMarketSnapshot(snapshot) {
    if (this.marketPricesEdited || !snapshot) {
      return;
    }
    if (!Array.isArray(snapshot.items) || snapshot.items.length === 0) {
      return;
    }
    if (typeof snapshot.date !== "string" || snapshot.unit !== "CNY/500g") {
      return;
    }
    for (var index = 0; index < snapshot.items.length; index = index + 1) {
      var item = snapshot.items[index];
      if (!item || typeof item.id !== "string" || !Number.isFinite(item.pricePerJin)) {
        return;
      }
    }
    if (snapshot.source !== "sjz" || snapshot.date < this.marketPriceDate) {
      return;
    }
    this.referencePrices = snapshot.items;
    this.scanOptions = snapshot.items.concat(EXTRA_PRICE_ITEMS);
    this.marketPrices = mergePersonalPrices(snapshot.items, this.personalPrices);
    if (snapshot.url && snapshot.url.startsWith("https://www.sjz.gov.cn/")) {
      this.marketUrl = snapshot.url;
    }
    this.marketPriceDate = snapshot.date;
  }

  /*
   * 计算当前选中的特价食材名称
   */
  function computeSelectedMarketName() {
    if (!this.selectedMarketIngredientId) {
      return "";
    }
    return findIngredientDisplayName(this.selectedMarketIngredientId);
  }

  /*
   * 计算菜价页按分类过滤后的价格条目
   */
  function computeFilteredMarketPrices() {
    if (this.marketCategory === "all") {
      return this.marketPrices;
    }
    var result = [];
    var index = 0;
    for (index = 0; index < this.marketPrices.length; index = index + 1) {
      if (this.marketPrices[index].category === this.marketCategory) {
        result.push(this.marketPrices[index]);
      }
    }
    return result;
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
      this.scanMessage = "可拍照或手动填写，下方设有三组示例";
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
    this.scanMessage = "示例数据，可修改后保存为个人报价";
    this.scanText = "";
    this.scanBusy = false;
    this.scanForm.activeSampleId = sample.id;
    this.scanForm.ingredientId = sample.ingredientId;
    this.scanForm.priceYuan = sample.priceYuan;
    this.scanForm.weightGrams = sample.weightGrams;
  }

  /*
   * 点选拍价签弹层中的对应食材芯片
   * 参数 ingredientId 为食材编号
   */
  function methodSelectScanIngredient(ingredientId) {
    this.scanForm.ingredientId = ingredientId;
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
      this.scanMessage = "图片过大，请选择小于 15 MB 的照片";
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
    this.scanMessage = "正在本机读取价签…";
    var page = this;

    /* 慢设备上允许用户切换手动录入，迟到的识别结果不再覆盖表单 */
    function allowManualEntry() {
      if (page.scanForm.previewUrl === url) {
        page.scanBusy = false;
        page.scanMessage = "识别超时，请手动填写";
      }
    }

    var timeout = window.setTimeout(allowManualEntry, OCR_TIMEOUT_MS);
    try {
      var text = await recognizeTag(url);
      if (this.scanForm.previewUrl !== url || !this.scanBusy) {
        return;
      }
      var result = parsePriceTag(text, this.scanOptions);
      this.scanText = text.slice(0, 200);
      this.scanForm.priceYuan = result.price;
      this.scanForm.weightGrams = result.grams;
      this.scanForm.ingredientId = result.ingredientId;
      this.scanMessage = "请核对食材、标价和克重，补齐未识别的项目";
    } catch (error) {
      if (this.scanForm.previewUrl === url) {
        this.scanMessage = "无法读取照片，请手动填写";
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
    vant.showToast("已更新「" + item.name + "」为 ¥" + newPerJin.toFixed(1) + "/斤");
  }

  return {
    data: createMarketState,
    mounted: loadMarketSnapshot,
    beforeUnmount: releasePricePreview,
    computed: {
      selectedMarketIngredientName: computeSelectedMarketName,
      filteredMarketPrices: computeFilteredMarketPrices,
      marketLinkedTitle: computeMarketLinkedTitle,
      scanConvertedPrice: computeScanConvertedPrice
    },
    methods: {
      handleToggleMarketFilter: methodToggleMarketFilter,
      handleClearMarketFilter: methodClearMarketFilter,
      getPriceDeltaColor: methodGetPriceDeltaColor,
      formatPriceDeltaText: methodFormatPriceDeltaText,
      restorePrice: restorePrice,
      handleOpenScanPopup: methodOpenScanPopup,
      handlePickScanSample: methodPickScanSample,
      handleSelectScanIngredient: methodSelectScanIngredient,
      handleScanFileChange: methodScanFileChange,
      handleConfirmScanPrice: methodConfirmScanPrice,
      applyMarketSnapshot: applyMarketSnapshot,
      releasePricePreview: releasePricePreview
    }
  };
}
