import * as api from "jsr:@supabase/server@^1";

// 登录名与昵称按字符计，密码还要检查编码后的字节数
const usernamePattern = /^[a-z0-9_一-龥]{3,15}$/;
// 只收大陆联系号码，不把未验证的号码当成登录凭据
const phonePattern = /^1[3-9][0-9]{9}$/;
const maxNicknameChars = 12;
const minPasswordLength = 6;
const maxPasswordBytes = 72;
// 每个来源在一个计数窗口内允许的注册请求数，窗口时长按毫秒计
const maxRequests = 12;
const minute = 60000;
const visits = new Map<string, number>();
let resetAt = 0;

// 用户名按字符编码，内部标识使用保留域名，不投递邮件
function accountId(name: string) {
  let id = "u";
  for (const letter of name) {
    const code = letter.charCodeAt(0).toString(16);
    id = id + code.padStart(4, "0");
  }
  return id + "@dishpoise.invalid";
}

// 在当前实例内限制连续注册次数，每分钟清空计数
function permitted(request: Request) {
  if (Date.now() >= resetAt) {
    visits.clear();
    resetAt = Date.now() + minute;
  }
  const address = request.headers.get("x-forwarded-for") || "unknown";
  const count = visits.get(address) || 0;
  visits.set(address, count + 1);
  return count < maxRequests;
}

// 注册成功后单独保存联系方式，避免把号码写进登录令牌
async function saveContact(context: api.SupabaseContext, id: string, phone: string) {
  try {
    const table = context.supabaseAdmin.from("account_details");
    const result = await table.insert({ user_id: id, contact_phone: phone });
    return !result.error;
  } catch {
    return false;
  }
}

// 先核对全部资料再创建用户，已有账号继续走原登录接口
async function register(request: Request, context: api.SupabaseContext) {
  if (request.method !== "POST") {
    return Response.json({ error: "method" }, { status: 405 });
  }
  if (!permitted(request)) {
    return Response.json({ error: "busy" }, { status: 429 });
  }
  try {
    const data = await request.json();
    if (!data || typeof data.phone !== "string" || !phonePattern.test(data.phone)) {
      return Response.json({ error: "phone" }, { status: 400 });
    }
    if (typeof data.username !== "string" || typeof data.nickname !== "string") {
      return Response.json({ error: "name" }, { status: 400 });
    }
    const name = data.username.trim().normalize("NFKC").toLowerCase();
    const nickname = data.nickname.trim();
    const password = data.password;
    if (!usernamePattern.test(name) || !nickname || nickname.length > maxNicknameChars) {
      return Response.json({ error: "name" }, { status: 400 });
    }
    if (typeof password !== "string" || !password.trim()) {
      return Response.json({ error: "password" }, { status: 400 });
    }
    const size = new TextEncoder().encode(password).length;
    if (Array.from(password).length < minPasswordLength || size > maxPasswordBytes) {
      return Response.json({ error: "password" }, { status: 400 });
    }
    const result = await context.supabaseAdmin.auth.admin.createUser({
      email: accountId(name),
      email_confirm: true,
      password: password,
      user_metadata: { nickname: nickname, bio: "" }
    });
    if (result.error) {
      const code = result.error.code;
      if (code === "email_exists" || code === "user_already_exists") {
        return Response.json({ error: "taken" }, { status: 409 });
      }
      return Response.json({ error: code || "registration" }, { status: 422 });
    }
    const saved = await saveContact(context, result.data.user.id, data.phone);
    return Response.json({ created: true, contactSaved: saved }, { status: 201 });
  } catch {
    return Response.json({ error: "request" }, { status: 400 });
  }
}

// 由平台处理浏览器跨域请求并检查项目的公开调用密钥
export default { fetch: api.withSupabase({ auth: "publishable" }, register) };
