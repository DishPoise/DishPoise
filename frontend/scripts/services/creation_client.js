/* 电脑在同源预览服务上推理，安卓使用手机主人本次输入的密钥直连 DeepSeek */
var CREATION_PROVIDER = {
  endpoint: "https://api.deepseek.com/chat/completions",
  model: "deepseek-flash",
  connectMs: 12000
};

/* 将服务端状态码翻译成可操作的提示，不把供应商的响应或密钥显示到页面 */
function creationServiceError(status) {
  if (status === 401 || status === 403) {
    return "无法验证 DeepSeek 密钥，请检查后再试";
  }
  if (status === 402) {
    return "DeepSeek 账户余额不足，可切换到离线试配";
  }
  if (status === 429) {
    return "生成请求较多，请稍后再试";
  }
  return "暂时无法生成，请检查网络或切换离线试配";
}

/* 两端从同一份配置生成教程要求，只允许模型选择已知动作 */
function tutorialInstruction() {
  var heats = CREATION_RULES.heats.join("、");
  var motions = Object.keys(CREATION_RULES.motions).join("、");
  var example = JSON.stringify(CREATION_RULES.example);
  return [CREATION_RULES.instruction, "可选火候：" + heats, "可选动作：" + motions, "格式示例：" + example].join("\n");
}

/* 手机只向固定的官方地址提交本次选项，禁用重定向 */
async function generateOnPhone(selection, key) {
  var bridge = getAndroidBridge();
  if (!bridge || !bridge.isPluginAvailable("CapacitorHttp")) {
    throw new Error("当前安装包缺少联网组件");
  }
  if (!key.trim()) {
    throw new Error("请填写自己的 DeepSeek API 密钥");
  }
  var messages = [
    { role: "system", content: tutorialInstruction() },
    { role: "user", content: JSON.stringify(selection) }
  ];
  var payload = {
    model: CREATION_PROVIDER.model,
    messages: messages,
    response_format: { type: "json_object" },
    thinking: { type: "disabled" },
    max_tokens: CREATION_RULES.maxTokens,
    stream: false
  };
  var response;
  try {
    response = await bridge.Plugins.CapacitorHttp.request({
      method: "POST",
      url: CREATION_PROVIDER.endpoint,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + key.trim() },
      data: payload,
      disableRedirects: true,
      connectTimeout: CREATION_PROVIDER.connectMs,
      readTimeout: CREATION_RULES.timeoutMs,
      responseType: "json"
    });
  } catch (error) {
    throw new Error("暂时连不上 DeepSeek，请检查手机网络");
  }
  if (response.status !== 200) {
    throw new Error(creationServiceError(response.status));
  }
  try {
    var answer = response.data.choices[0].message.content;
    return JSON.parse(answer);
  } catch (error) {
    throw new Error("收到的菜谱不完整，请重新生成");
  }
}

/* 浏览器只给本机预览服务发送食材和做菜要求 */
async function generateOnComputer(selection, controller) {
  if (window.location.protocol === "file:") {
    throw new Error("请从本地预览服务打开自创页面");
  }
  /* 给首次加载模型留出时间，超过上限就结束等待 */
  function timeout() {
    controller.abort();
  }
  var timer = window.setTimeout(timeout, CREATION_RULES.timeoutMs);
  var response;
  var result;
  try {
    response = await fetch(CREATION_RULES.path, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(selection), signal: controller.signal
    });
    result = await response.json();
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error("等待生成超时，请重试");
    }
    throw new Error("请检查电脑上的预览服务是否已启动");
  } finally {
    window.clearTimeout(timer);
  }
  if (!response.ok) {
    var unavailable = new Error(result.error || creationServiceError(response.status));
    unavailable.serviceUnavailable = true;
    throw unavailable;
  }
  return result;
}
