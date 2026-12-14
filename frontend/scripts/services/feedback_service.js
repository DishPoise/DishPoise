/* 正文上限与数据库一致，收件箱按编号向前翻页，避免新消息挤乱页码 */
var INBOX_RULES = {
  reader: "octorange",
  maxChars: 2000,
  pageSize: 12,
  refreshMs: 45000
};

/* 同一份反馈重试时沿用原回执，避免断网重发产生两条消息 */
function feedbackReceipt() {
  var bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  var receipt = "";
  for (var byte of bytes) {
    receipt = receipt + byte.toString(16).padStart(2, "0");
  }
  return receipt;
}

/* 只向界面返回可操作的提示，保留原稿供稍后重试 */
function feedbackFailure(error) {
  if (error && error.message === "feedback_busy") {
    return "反馈较多，请稍后再试";
  }
  if (error && (error.code === "42501" || error.code === "PGRST301")) {
    return "请重新登录后再试";
  }
  return "暂时连不上反馈服务，请稍后重试";
}

/* 使用登录模块已建立的客户端，访客也可发送，读取和标记由数据库核对账号 */
function createFeedbackApi(client) {
  /* 不附带昵称、位置或设备信息，也不要求服务器返回刚写入的内容 */
  async function send(receipt, body) {
    var result = await client.from("app_feedback").insert({ receipt: receipt, body: body });
    if (result.error && result.error.code !== "23505") {
      throw result.error;
    }
  }

  /* 只有已绑定的账号能读到自己的收件资格 */
  async function isReader() {
    var result = await client.from("feedback_readers").select("account").limit(1);
    if (result.error) {
      throw result.error;
    }
    return result.data.length === 1;
  }

  /* 多取一条判断是否还有更早的消息，首页只拉取最近的反馈 */
  async function inbox(before) {
    var query = client.from("app_feedback").select("id,body,created_at,is_read");
    if (before) {
      query = query.lt("id", before);
    }
    var result = await query.order("id", { ascending: false }).limit(INBOX_RULES.pageSize + 1);
    if (result.error) {
      throw result.error;
    }
    return result.data;
  }

  /* 核对更新结果，避免离线或权限变化时把未读误标为已读 */
  async function markRead(id) {
    var request = client.from("app_feedback").update({ is_read: true }).eq("id", id);
    var result = await request.select("id").single();
    if (result.error || result.data.id !== id) {
      throw new Error("无法标记已读");
    }
  }

  return { send: send, isReader: isReader, inbox: inbox, markRead: markRead };
}
