// 目前只收中国大陆联系号码，允许从通讯录粘贴带区号、空格或短横线的写法
var CONTACT_NUMBER = {
  pattern: /^1[3-9][0-9]{9}$/,
  tailLength: 4,
  invalid: "请填写 11 位中国大陆手机号"
};

/* 将输入统一成 11 位号码，无法识别时返回空串 */
function contactNumber(value) {
  var input = String(value || "").normalize("NFKC");
  var digits = input.replace(/[\s-]/g, "").replace(/^(\+86|0086)/, "");
  if (!CONTACT_NUMBER.pattern.test(digits)) {
    return "";
  }
  return digits;
}

/* 登录、注册和修改密码都按字符数检查下限，按 UTF-8 字节数检查上限 */
function passwordProblem(password) {
  if (!password.trim() || Array.from(password).length < PROFILE_LIMITS.minPasswordLength) {
    return "密码至少需要 " + PROFILE_LIMITS.minPasswordLength + " 个字符";
  }
  var size = new TextEncoder().encode(password).length;
  if (size > CLOUD_ACCOUNT.maxPasswordBytes) {
    return "密码太长，请缩短后重试";
  }
  return "";
}

/* 账号资料独立于厨房备份，服务端通过会话确认每次读写的归属 */
function createAccountDetails(client) {
  /* 只读取当前账号的缩略图和尾号 */
  async function read(ownerId) {
    var table = client.from("account_details");
    var result = await table.select("avatar,phone_tail").eq("user_id", ownerId).maybeSingle();
    if (result.error) {
      throw new Error("暂时无法加载头像和手机号");
    }
    var row = result.data || {};
    return { photo: validAvatar(row.avatar), tail: row.phone_tail || "" };
  }

  /* 一次只保存一项，清空时传入数据库空值 */
  async function write(field, value) {
    var result = await client.rpc("save_account_detail", {
      field_name: field,
      field_value: value || null
    });
    if (result.error) {
      throw new Error("未能保存，请检查网络后重试");
    }
  }

  /* 使用当前账号重新验证原密码，验证通过后才提交新密码 */
  async function changePassword(ownerId, current, replacement) {
    var identity = await client.auth.getUser();
    if (identity.error || !identity.data.user || identity.data.user.id !== ownerId) {
      throw new Error("请重新登录后修改密码");
    }
    var credentials = { email: identity.data.user.email, password: current };
    var verified = await client.auth.signInWithPassword(credentials);
    if (verified.error) {
      if (verified.error.code === "invalid_credentials") {
        throw new Error("当前密码不正确");
      }
      throw accountError(verified.error);
    }
    if (verified.data.user.id !== ownerId) {
      throw new Error("账号已切换，请重新登录");
    }
    var updated = await client.auth.updateUser({ current_password: current, password: replacement });
    if (updated.error) {
      if (updated.error.code === "weak_password") {
        throw new Error("请换一个更难猜的密码");
      }
      if (updated.error.status === 429) {
        throw accountError(updated.error);
      }
      throw new Error("未能确认修改结果，请重新登录后检查");
    }
  }

  return { read: read, write: write, changePassword: changePassword };
}
