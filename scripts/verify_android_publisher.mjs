/* 在隔离进程中模拟 GitHub 和对象存储，不创建真实发布或删除任何云端文件 */
import assert from "node:assert/strict";

const sourceFile = "supabase/functions/android-publisher/index.ts";
const project = "https://example.invalid";
const tag = "v1.16.2";
const apkName = "DishPoise-v1.16.2-27.apk";
const oldName = "DishPoise-v1.16.1-26.apk";
const newName = "DishPoise-v1.17.0-28.apk";
const digest = "sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
const files = new Map();
const token = crypto.randomUUID().padEnd(44, "x");
const release = {
  draft: false, prerelease: false, tag_name: tag, body: "测试发布",
  assets: [{ name: apkName, digest: digest, size: 3 }]
};
let handler;
let content = "abc";

// 把测试入口保存在本进程，不占用真实监听端口
function rememberHandler(callback) {
  handler = callback;
}

// 所有系统调用都返回测试数据，未约定的路径立即中止
async function fakeResponse(url, options) {
  const target = new URL(url);
  if (target.host === "api.github.com") {
    assert.equal(target.pathname, "/repos/Windy-Field/DishPoise/releases/latest");
    return Response.json(release);
  }
  if (target.host === "github.com") {
    assert.equal(target.pathname, "/Windy-Field/DishPoise/releases/download/" + tag + "/" + apkName);
    return new Response(content);
  }
  assert.equal(target.origin, project);
  const root = "/storage/v1/object/";
  const bucket = "dishpoise-updates";
  if (target.pathname === root + "list/" + bucket) {
    const query = JSON.parse(options.body);
    const all = [];
    for (const name of files.keys()) {
      all.push({ name: name, id: name });
    }
    return Response.json(all.slice(query.offset, query.offset + query.limit));
  }
  if (target.pathname === root + bucket && options.method === "DELETE") {
    const removed = [];
    for (const name of JSON.parse(options.body).prefixes) {
      assert.equal(name, oldName);
      files.delete(name);
      removed.push({ name: name });
    }
    return Response.json(removed);
  }
  const prefix = root + bucket + "/";
  assert.ok(target.pathname.startsWith(prefix));
  const filename = target.pathname.slice(prefix.length);
  if (options.method === "POST") {
    files.set(filename, await new Response(options.body).text());
    return Response.json({ Key: filename });
  }
  assert.equal(filename, "latest.json");
  return new Response(files.get(filename));
}

// 用测试口令发起请求，也能模拟口令错误和旧版本重复提交
async function invoke(action, version, credential) {
  const options = {
    method: "POST",
    headers: { "X-DishPoise-Publisher": credential },
    body: JSON.stringify({ action: action, tag: version })
  };
  const response = await handler(new Request(project, options));
  return response.status;
}

// 只在内存里的源码副本替换摘要，验证正式入口的鉴权逻辑
async function loadPublisher() {
  const bytes = new TextEncoder().encode(token);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  let binary = "";
  for (const byte of hash) {
    binary = binary + String.fromCharCode(byte);
  }
  const source = await Deno.readTextFile(sourceFile);
  const sourceWithTestKey = source.replace(/const publisherHash = "[^"]+";/, 'const publisherHash = "' + btoa(binary) + '";');
  await import("data:application/typescript," + encodeURIComponent(sourceWithTestKey));
}

Deno.env.set("SUPABASE_URL", project);
Deno.env.set("SUPABASE_SECRET_KEYS", "{}");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "local-test");
Deno.serve = rememberHandler;
globalThis.fetch = fakeResponse;
await loadPublisher();
for (let index = 0; index < 106; index = index + 1) {
  files.set("keep-" + index, "test");
}
files.set(oldName, "old");
files.set(newName, "next");
files.set("latest.json", "{}");
assert.equal(await invoke("status", tag, "z".repeat(44)), 403);
assert.equal(await invoke("status", tag, token), 200);
assert.equal(await invoke("other", tag, token), 400);
assert.equal(await invoke("sync", "v1.16.0", token), 502);
content = "bad";
assert.equal(await invoke("sync", tag, token), 502);
assert.ok(!files.has(apkName));
content = "abc";
assert.equal(await invoke("sync", tag, token), 200);
assert.equal(files.get(apkName), content);
assert.equal(await invoke("clean", tag, token), 502);
assert.ok(files.has(oldName));
assert.equal(await invoke("promote", tag, token), 200);
assert.equal(await invoke("clean", tag, token), 200);
assert.equal(files.size, 109);
assert.ok(files.has(newName));
assert.ok(!files.has(oldName));
assert.equal(await invoke("clean", tag, token), 200);
console.log("ANDROID_PUBLISHER_TESTS_PASSED");
