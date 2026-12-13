import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { CREATION_RULES, AVOID_INGREDIENT_OPTIONS, buildCreationDraft, creationAvoided } from "./tutorial.js";

const providerUrl = "https://api.deepseek.com/chat/completions";
const providerModel = "deepseek-flash";
const providerTimeout = 75000;
const maxBodyBytes = 4096;
const allowedHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "OPTIONS, POST",
  "Cache-Control": "no-store"
};

type Selection = {
  ingredients: string[];
  flavors: string[];
  cuisine: string;
  style: string;
  idea: string;
  avoid: string[];
};

// 让安卓和网页收到相同的业务错误码，不回传服务商原文
function reply(status: number, body: object) {
  return Response.json(body, { status: status, headers: allowedHeaders });
}

// 只接收短名称，防止把额外的指令或整段对话作为选项发给模型
function choiceList(values: unknown, limit: number): string[] {
  if (!Array.isArray(values) || values.length > limit) {
    throw new Error("选项数量不合适");
  }
  const names: string[] = [];
  for (const name of values) {
    if (typeof name !== "string" || name.length > CREATION_RULES.maxName || !/^[一-鿿A-Za-z·]+$/.test(name)) {
      throw new Error("选项名称不合适");
    }
    if (!names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

// 把手机上的忌口名称还原成教程检查使用的食材编号
function avoidIds(labels: string[]) {
  const ids: string[] = [];
  for (const option of AVOID_INGREDIENT_OPTIONS) {
    if (labels.includes(option.label)) {
      ids.push(option.id);
    }
  }
  if (labels.length !== ids.length) {
    throw new Error("忌口选项无法识别");
  }
  return ids;
}

// 菜系提示和模型参数均由云端决定，忽略请求中多余的字段
function readSelection(body: Selection) {
  const rules = CREATION_RULES;
  const ingredients = choiceList(body.ingredients, rules.maxFoods);
  const flavors = choiceList(body.flavors, rules.maxFlavors);
  const avoid = choiceList(body.avoid, AVOID_INGREDIENT_OPTIONS.length);
  const blocked = avoidIds(avoid);
  for (const name of ingredients) {
    if (creationAvoided(name, blocked)) {
      throw new Error("选料与忌口冲突");
    }
  }
  for (const flavor of flavors) {
    if (!rules.flavors.includes(flavor)) {
      throw new Error("口味不合适");
    }
  }
  const cuisine = body.cuisine;
  if (cuisine !== "" && !rules.cuisines.includes(cuisine)) {
    throw new Error("菜系不合适");
  }
  if (typeof body.idea !== "string" || body.idea.length > rules.maxIdea) {
    throw new Error("备注不合适");
  }
  const idea = body.idea.trim();
  if (!ingredients.length || !(idea || cuisine || flavors.length)) {
    throw new Error("缺少食材或做法要求");
  }
  const styles: Record<string, string> = rules.styles;
  return {
    ingredients: ingredients, cuisine: cuisine, style: styles[cuisine] || "",
    flavors: flavors, idea: idea, avoid: avoid
  };
}

// 单次生成只调用一次模型，缺料或用量不对的结果不计入成功次数
async function requestDish(selection: Selection, key: string) {
  const rules = CREATION_RULES;
  const prompt = [
    rules.instruction, "可选火候：" + rules.heats.join("、"),
    "可选动作：" + Object.keys(rules.motions).join("、"), "格式示例：" + JSON.stringify(rules.example)
  ];
  const payload = {
    model: providerModel,
    messages: [
      { role: "system", content: prompt.join("\n") },
      { role: "user", content: JSON.stringify(selection) }
    ],
    response_format: { type: "json_object" },
    thinking: { type: "disabled" },
    max_tokens: rules.maxTokens,
    stream: false
  };
  const response = await fetch(providerUrl, {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    redirect: "error",
    signal: AbortSignal.timeout(providerTimeout)
  });
  if (!response.ok) {
    throw new Error("模型暂不可用");
  }
  try {
    const result = await response.json();
    const message = result.choices[0];
    if (message.finish_reason !== "stop") {
      return null;
    }
    const dish = JSON.parse(message.message.content);
    buildCreationDraft(dish, selection, avoidIds(selection.avoid));
    return dish;
  } catch {
    return null;
  }
}

// 每次在认证服务核实身份，服务端权限只用于读写调用记录
async function createRecipe(request: Request) {
  if (request.method === "OPTIONS") {
    return new Response(null, { headers: allowedHeaders });
  }
  if (request.method !== "POST") {
    return reply(405, { error: "method" });
  }
  const authorization = request.headers.get("authorization") || "";
  if (!authorization.startsWith("Bearer ")) {
    return reply(401, { error: "login" });
  }
  const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
  const adminKey = keys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const admin = createClient(Deno.env.get("SUPABASE_URL") || "", adminKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const identity = await admin.auth.getUser(authorization.slice(7));
  const user = identity.data.user;
  if (identity.error || !user || user.is_anonymous || !user.email_confirmed_at) {
    return reply(401, { error: "login" });
  }
  const key = (Deno.env.get("DEEPSEEK_API_KEY") || "").trim();
  if (!key) {
    return reply(503, { error: "disabled" });
  }
  let selection = null;
  try {
    const size = Number(request.headers.get("content-length"));
    if (size > maxBodyBytes) {
      return reply(413, { error: "input" });
    }
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength > maxBodyBytes) {
      return reply(413, { error: "input" });
    }
    const body = JSON.parse(new TextDecoder().decode(bytes));
    if (body.operation !== "quota") {
      selection = readSelection(body);
    }
  } catch {
    return reply(400, { error: "input" });
  }

  // 查询额度不占名额，生成时必须先在数据库里成功预留
  const quota = await admin.rpc("recipe_quota", { account_id: user.id, reserve_slot: Boolean(selection) });
  if (quota.error || !quota.data) {
    return reply(503, { error: "quota" });
  }
  const slot = quota.data;
  // 给旧版保留普通名额字段，新版根据云端名单显示不限次数
  const unlimited = slot.unlimited === true;
  if (slot.error) {
    return reply(429, { error: slot.error, remaining: slot.remaining });
  }
  if (!selection) {
    return reply(200, { unlimited: unlimited, remaining: slot.remaining });
  }
  if (!slot.ticket) {
    return reply(503, { error: "quota" });
  }
  let dish = null;
  let failure = "invalid";
  try {
    dish = await requestDish(selection, key);
  } catch {
    failure = "provider";
  }
  const calls = admin.from("ai_recipe_calls");
  const updated = calls.update({ succeeded: Boolean(dish) }).eq("ticket", slot.ticket);
  const saved = await updated.select("ticket").single();
  if (saved.error) {
    return reply(503, { error: "quota" });
  }
  if (!dish) {
    return reply(502, { error: failure });
  }
  let remaining = slot.remaining;
  if (!unlimited) {
    remaining = remaining - 1;
  }
  return reply(200, { recipe: dish, unlimited: unlimited, remaining: remaining });
}

// 不向客户端或日志输出可能包含账号和请求内容的异常
async function handle(request: Request) {
  try {
    return await createRecipe(request);
  } catch {
    return reply(503, { error: "unavailable" });
  }
}

Deno.serve(handle);
