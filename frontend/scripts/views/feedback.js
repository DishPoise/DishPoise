/* 反馈只在本次使用中保留草稿，切换账号后清空 */
function createFeedbackView() {
  var ownerVersion = 0;
  var inboxVersion = 0;
  var refreshTimer = null;
  var pending = null;

  /* 草稿和收件箱分开，刷新收件箱不影响用户的输入 */
  function initialState() {
    return {
      feedbackLimit: INBOX_RULES.maxChars,
      feedbackApi: null,
      feedbackDraft: "",
      feedbackSending: false,
      feedbackLoading: false,
      feedbackRows: [],
      feedbackMore: false,
      feedbackError: "",
      feedbackDenied: false
    };
  }

  /* 登录名用于选择入口，实际读取仍由数据库核对账号编号 */
  function readingFeedback() {
    return this.accountState.isLoggedIn && !this.feedbackDenied &&
      this.accountState.username === INBOX_RULES.reader;
  }

  /* 菜单与面板共用标题 */
  function feedbackTitle() {
    if (this.readingFeedback) {
      return "阅读反馈";
    }
    return "问题反馈";
  }

  /* 只有服务器确认收到才清空输入，同一份正文重试时沿用原回执 */
  async function sendFeedback() {
    var text = this.feedbackDraft.trim();
    if (this.feedbackSending || this.readingFeedback) {
      return;
    }
    if (!text || text.length > INBOX_RULES.maxChars) {
      vant.showToast("请填写反馈内容");
      return;
    }
    if (!this.feedbackApi || navigator.onLine === false) {
      this.feedbackError = "请联网后重试，草稿已保留";
      return;
    }
    if (!pending || pending.body !== text) {
      pending = { body: text, receipt: feedbackReceipt() };
    }
    var owner = ownerVersion;
    this.feedbackSending = true;
    this.feedbackError = "";
    try {
      await this.feedbackApi.send(pending.receipt, text);
      if (owner === ownerVersion) {
        this.feedbackDraft = "";
        pending = null;
        vant.showToast("已发送给管理员");
        if (this.profileSubPage === "feedback") {
          this.openProfilePanel("menu");
        }
      }
    } catch (error) {
      if (owner === ownerVersion) {
        this.feedbackError = feedbackFailure(error);
      }
    } finally {
      if (owner === ownerVersion) {
        this.feedbackSending = false;
      }
    }
  }

  /* 翻到较早的消息后暂停自动刷新，避免打断阅读 */
  function refreshAtTop() {
    var body = this.$refs.profilePanelBody;
    if (!document.hidden && body && body.scrollTop === 0 && this.feedbackRows.length <= INBOX_RULES.pageSize) {
      this.loadFeedback(false);
    }
  }

  /* 先核对收件人，再按编号向前翻页。离开后丢弃迟到的结果 */
  async function loadFeedback(older) {
    if (!this.readingFeedback || this.profileSubPage !== "feedback" || this.feedbackLoading) {
      return;
    }
    if (!this.feedbackApi || this.offlineKitchenOpen || navigator.onLine === false) {
      this.feedbackError = "联网后可查看最新反馈";
      return;
    }
    var version = inboxVersion;
    this.feedbackLoading = true;
    this.feedbackError = "";
    try {
      var allowed = await this.feedbackApi.isReader();
      if (version !== inboxVersion) {
        return;
      }
      if (!allowed) {
        this.feedbackDenied = true;
        this.feedbackRows = [];
        return;
      }
      var before = null;
      if (older && this.feedbackRows.length) {
        before = this.feedbackRows[this.feedbackRows.length - 1].id;
      }
      var rows = await this.feedbackApi.inbox(before);
      if (version !== inboxVersion) {
        return;
      }
      this.feedbackMore = rows.length > INBOX_RULES.pageSize;
      var batch = rows.slice(0, INBOX_RULES.pageSize);
      if (older) {
        this.feedbackRows = this.feedbackRows.concat(batch);
      } else {
        this.feedbackRows = batch;
      }
    } catch (error) {
      if (version === inboxVersion) {
        this.feedbackError = feedbackFailure(error);
      }
    } finally {
      if (version === inboxVersion) {
        this.feedbackLoading = false;
      }
    }
  }

  /* 展开正文才算读过，收起和翻页不改变其他消息 */
  async function readFeedback(row, event) {
    if (!event.target.open || row.is_read || row.marking || !this.readingFeedback) {
      return;
    }
    var version = inboxVersion;
    row.marking = true;
    try {
      await this.feedbackApi.markRead(row.id);
      if (version === inboxVersion) {
        row.is_read = true;
      }
    } catch (error) {
      if (version === inboxVersion) {
        vant.showToast("未能标记已读，请稍后重试");
      }
    } finally {
      row.marking = false;
    }
  }

  /* 离开收件箱后不再联网，也不缓存收到的正文 */
  function stopReading() {
    window.clearInterval(refreshTimer);
    refreshTimer = null;
    inboxVersion = inboxVersion + 1;
    this.feedbackLoading = false;
    if (this.profileContent !== "feedback") {
      this.feedbackRows = [];
      this.feedbackMore = false;
    }
  }

  /* 只在管理员打开收件箱时自动收取 */
  function feedbackPageChanged(page) {
    stopReading.call(this);
    if (page === "feedback" && this.readingFeedback) {
      this.loadFeedback(false);
      refreshTimer = window.setInterval(this.refreshAtTop, INBOX_RULES.refreshMs);
    }
  }

  /* 清空上一位用户的草稿，并丢弃仍在返回途中的结果 */
  function feedbackOwnerChanged() {
    ownerVersion = ownerVersion + 1;
    pending = null;
    this.feedbackRows = [];
    this.feedbackMore = false;
    this.feedbackDraft = "";
    this.feedbackSending = false;
    this.feedbackDenied = false;
    this.feedbackError = "";
    feedbackPageChanged.call(this, this.profileSubPage);
  }

  /* 等收起动画结束再清除列表，避免长面板在离场时突然变短 */
  function releaseInbox(page) {
    if (page !== "feedback") {
      this.feedbackRows = [];
      this.feedbackMore = false;
    }
  }

  /* 恢复联网后只重查收件箱，不丢弃普通用户的草稿 */
  function feedbackConnectionChanged() {
    if (this.readingFeedback) {
      this.feedbackRows = [];
      this.feedbackMore = false;
      feedbackPageChanged.call(this, this.profileSubPage);
    }
  }

  /* 收起时只显示摘要，展开后由 Markdown 组件排版 */
  function feedbackSummary(row) {
    return markdownText(row.body).replace(/\s+/g, " ") || "查看反馈";
  }

  /* 按当前手机的时间显示收件日期 */
  function feedbackDate(row) {
    var date = new Date(row.created_at);
    return date.toLocaleString("zh-CN", {
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false
    });
  }

  return {
    data: initialState,
    beforeUnmount: stopReading,
    watch: {
      "accountState.username": feedbackOwnerChanged,
      profileSubPage: feedbackPageChanged,
      profileContent: releaseInbox,
      offlineKitchenOpen: feedbackConnectionChanged
    },
    computed: { readingFeedback: readingFeedback, feedbackTitle: feedbackTitle },
    methods: {
      sendFeedback: sendFeedback,
      loadFeedback: loadFeedback,
      refreshAtTop: refreshAtTop,
      readFeedback: readFeedback,
      feedbackSummary: feedbackSummary,
      feedbackDate: feedbackDate
    }
  };
}
