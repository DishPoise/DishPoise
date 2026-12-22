const assert = require("node:assert/strict");

/* 在独立账号下模拟资料读写，所有数据都留在测试页面 */
function startAccountTest() {
  var page = document.querySelector("#app")._vnode.component.proxy;
  var avatar = "";
  var tail = "";

  /* 每次读取只返回缩略图和手机号尾号 */
  async function read() {
    return { photo: avatar, tail: tail };
  }

  /* 复用页面的登录状态，模拟资料接口只更新一个字段 */
  async function write(field, value) {
    if (field === "phone") {
      tail = value.slice(-4);
    } else {
      avatar = value;
    }
  }

  /* 原密码不匹配时保留用户输入的新密码，便于修改 */
  async function changePassword(owner, oldValue, newValue) {
    if (owner !== "test-owner" || oldValue !== "test-previous" || newValue !== "test-next") {
      throw new Error("当前密码不正确");
    }
  }

  page.accountState.username = "test";
  page.accountState.isLoggedIn = true;
  page.connectDetails({ read: read, write: write, changePassword: changePassword }, "test-owner");
  page.openAccountSettings();
}

/* 确认老账号能直接使用，号码只显示尾号，选图必须点保存才生效 */
async function verifyAccountDetails(page) {
  await page.evaluate(startAccountTest);
  const sheet = page.locator(".profile-sheet");
  await sheet.getByText("选填", { exact: true }).click();
  await sheet.getByPlaceholder("11 位中国大陆手机号").fill("13800001234");
  await sheet.getByText("保存手机号", { exact: true }).click();
  await sheet.getByText("尾号 1234").waitFor();
  await sheet.getByText("修改密码", { exact: true }).click();
  const fields = sheet.locator(".account-edit input");
  await fields.nth(0).fill("incorrect");
  await fields.nth(1).fill("test-next");
  await fields.nth(2).fill("different");
  const submit = sheet.getByText("确认修改", { exact: true });
  await submit.click();
  await page.locator(".van-toast--bottom").filter({ hasText: "不一致" }).waitFor();
  await fields.nth(2).fill("test-next");
  await submit.click();
  await page.locator(".van-toast--bottom").filter({ hasText: "当前密码不正确" }).waitFor();
  await fields.nth(0).fill("test-previous");
  await submit.click();
  await page.locator(".van-toast--bottom").filter({ hasText: "密码已修改" }).waitFor();
  await page.getByLabel("返回设置").click();
  await page.locator(".settings-menu").getByText("个人资料与厨房").click();
  const picker = sheet.locator(".avatar-editor input");
  const picture = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+yC6sAAAAASUVORK5CYII=", "base64");
  await picker.setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: picture });
  const preview = sheet.getByAltText("头像预览");
  await preview.waitFor();
  assert.match(await preview.getAttribute("src"), /^data:image\/jpeg;base64,/);
  assert.equal(await page.locator(".profile-main-view .account-avatar img").count(), 0);
  await sheet.getByText("保存", { exact: true }).click();
  const photo = page.locator(".profile-main-view .account-avatar img");
  await photo.waitFor();
  await page.getByLabel("编辑头像和资料").click();
  await sheet.getByText("移除照片").click();
  await sheet.getByText("保存", { exact: true }).click();
  await photo.waitFor({ state: "detached" });
}

module.exports = verifyAccountDetails;
