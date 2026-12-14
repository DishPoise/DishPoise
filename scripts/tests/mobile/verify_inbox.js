/* 在隔离浏览器里复用实际登录客户端，拦截所有反馈请求，避免写入线上收件箱 */
const assert = require("node:assert/strict");
const longName = "这是一个特别长的厨房昵称";
const draft = "## 改进建议\n\n请增加 **牛肉** 的用量提示";

// 登出和重新登录沿用同一页面，以便检查草稿和已收到的正文有没有残留
function setIdentity(user) {
  const app = document.querySelector("#app")._vnode.component.proxy;
  app.accountState.username = user.username;
  app.accountState.nickname = user.nickname;
  app.accountState.isLoggedIn = Boolean(user.username);
}

/* 比较文字与窗口，并检查左侧品牌、日期和按钮没有互相遮挡 */
function readName() {
  const view = document.querySelector(".nav-name-window");
  const text = view.firstElementChild;
  const brand = document.querySelector(".nav-brand-trigger").getBoundingClientRect();
  const timer = document.querySelector(".nav-icon-btn").getBoundingClientRect();
  const clock = document.querySelector(".nav-clock").getBoundingClientRect();
  return {
    animation: getComputedStyle(text).animationName,
    overflow: text.scrollWidth > view.clientWidth,
    fits: brand.right < timer.left && view.getBoundingClientRect().right <= clock.left
  };
}

/* 等浏览器测量完新的可用宽度再断言 */
function scrolling() {
  return document.querySelector(".nav-name-window").classList.contains("name-overflow");
}

/* 只有超长名字运动，手机关闭动效后仍保留完整的无障碍名称 */
async function checkName(page) {
  await page.evaluate(setIdentity, { username: "testuser", nickname: longName });
  for (const width of [320, 360, 390, 440]) {
    await page.setViewportSize({ width: width, height: 844 });
    await page.waitForFunction(scrolling);
    const name = await page.evaluate(readName);
    assert.ok(name.overflow && name.fits);
    assert.equal(name.animation, "readNavName");
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal((await page.evaluate(readName)).animation, "none");
  await page.getByLabel("个人主页，" + longName).waitFor();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(setIdentity, { username: "testuser", nickname: "小雨" });
  const shortName = await page.evaluate(readName);
  assert.equal(shortName.animation, "none");
  assert.ok(!shortName.overflow);
}

/* 让同昵称的普通用户和访客先后打开入口 */
async function openForm(page) {
  await page.getByLabel("个人信息设置", { exact: true }).click();
  await page.locator(".settings-menu").getByText("问题反馈").click();
  await page.getByLabel("遇到了什么问题？").waitFor();
}

/* 第一次模拟断网，检查第二次提交沿用同一个回执 */
async function checkSender(page) {
  const calls = [];
  /* 响应只返回收件结果，不回传其他用户信息 */
  async function send(route) {
    const request = route.request();
    assert.equal(request.method(), "POST");
    calls.push(request.postDataJSON());
    if (calls.length === 1) {
      await route.abort();
      return;
    }
    await route.fulfill({ status: 201, body: "" });
  }
  await page.route("**/rest/v1/app_feedback*", send);
  await page.evaluate(setIdentity, { username: "ordinary", nickname: "Octorange" });
  await page.locator(".van-tabbar-item").last().click();
  await openForm(page);
  const input = page.locator("#feedback-body");
  const submit = page.getByText("发送反馈", { exact: true });
  assert.ok(await submit.isDisabled());
  await input.fill("这是普通账号的草稿");
  await page.evaluate(setIdentity, { username: "", nickname: "访客" });
  assert.equal(await input.inputValue(), "");
  await input.fill(draft);
  await page.locator(".feedback-panel .md-preview strong").getByText("牛肉").waitFor();
  await submit.click();
  await page.locator(".feedback-error").waitFor();
  assert.equal(await input.inputValue(), draft);
  await submit.click();
  await page.locator(".settings-menu").waitFor();
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0], calls[1]);
  assert.deepEqual(Object.keys(calls[0]).sort(), ["body", "receipt"]);
  assert.equal(calls[0].body, draft);
  await page.unroute("**/rest/v1/app_feedback*", send);
}

/* 收件人换昵称后依然可以阅读，展开才标记已读，退出后清除正文 */
async function checkReader(page) {
  var read = 0;
  /* 模拟行级权限检查 */
  async function permission(route) {
    await route.fulfill({ json: [{ account: "test-recipient" }] });
  }
  /* 只有更新已读状态时允许写入 */
  async function mailbox(route) {
    const request = route.request();
    if (request.method() === "PATCH") {
      assert.deepEqual(request.postDataJSON(), { is_read: true });
      read = read + 1;
      await route.fulfill({ json: { id: 21 } });
      return;
    }
    const query = new URL(request.url()).searchParams;
    assert.equal(query.get("order"), "id.desc");
    const rows = [];
    for (var id = 21; id > 8; id = id - 1) {
      rows.push({ id: id, body: draft, is_read: false, created_at: "2026-12-14T08:30:00Z" });
    }
    if (query.has("id")) {
      assert.equal(query.get("id"), "lt.10");
      await route.fulfill({ json: rows.slice(12) });
      return;
    }
    await route.fulfill({ json: rows });
  }
  await page.route("**/rest/v1/feedback_readers*", permission);
  await page.route("**/rest/v1/app_feedback*", mailbox);
  await page.evaluate(setIdentity, { username: "octorange", nickname: "厨房小助手" });
  await page.locator(".settings-menu").getByText("阅读反馈").click();
  const messages = page.locator(".feedback-letter");
  await messages.first().waitFor();
  assert.equal(await messages.count(), 12);
  assert.equal(await page.locator("#feedback-body").count(), 0);
  assert.equal(read, 0);
  await messages.first().locator("summary").click();
  await messages.first().locator(".md-copy strong").getByText("牛肉").waitFor();
  await messages.first().getByText("未读").waitFor({ state: "hidden" });
  assert.equal(read, 1);
  await page.getByText("查看更早的反馈").click();
  await messages.nth(12).waitFor();
  assert.equal(await messages.count(), 13);
  await page.evaluate(setIdentity, { username: "", nickname: "访客" });
  await page.locator("#feedback-body").waitFor();
  assert.equal(await messages.count(), 0);
}

/* 运行导航和反馈界面的窄屏测试 */
async function verifyInbox(browser, serveLocal, loaded) {
  const page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 360, height: 844 } });
  page.setDefaultTimeout(7500);
  await page.route("**/*", serveLocal);
  await page.goto("http://localhost/index.html");
  await page.waitForFunction(loaded);
  await page.locator(".splash-curtain").waitFor({ state: "hidden" });
  await checkName(page);
  await checkSender(page);
  await checkReader(page);
  await page.close();
}

module.exports = verifyInbox;
