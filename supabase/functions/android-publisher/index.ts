import { createClient } from "npm:@supabase/supabase-js@2.120.0";

// 只接收签名电脑的发布请求。这里保存随机口令的 SHA-256 摘要
const publisherHash = "MGydVxQzhvSwjiZ7SA0uWSyQE4WWD48sKMnt6mdAKoM=";
const bucketName = "dishpoise-updates";
const manifestName = "latest.json";
const repository = "Windy-Field/DishPoise";
const latestUrl = "https://api.github.com/repos/" + repository + "/releases/latest";
const downloadRoot = "https://github.com/" + repository + "/releases/download/";
// 单文件上限以字节计。每页列出一百个对象，先列完再删除，避免翻页漏掉文件
const fileLimit = 50000000;
// 每页列出的文件数量，清单缓存时间按秒计，下载超时按毫秒计
const pageSize = 100;
const manifestCacheSeconds = "60";
const timeoutMs = 90000;
// 专用发布凭据按编码后的字符数检查，再核对摘要
const credentialLength = 44;
const tagFormat = /^v[0-9]+\.[0-9]+\.[0-9]+$/;
const apkFormat = /^DishPoise-(v[0-9]+\.[0-9]+\.[0-9]+)-([1-9][0-9]{0,8})\.apk$/;

// 只有这个函数能使用云端密钥，客户端无法指定存储桶、路径或任意文件内容
function updateBucket() {
  const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
  const key = keys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const project = Deno.env.get("SUPABASE_URL");
  if (!project || !key) {
    throw new Error("存储配置缺失");
  }
  return createClient(project, key).storage.from(bucketName);
}

type Bucket = ReturnType<typeof updateBucket>;

// 计算请求凭据和安装包的摘要，不记录口令或用户信息
async function sha256(bytes: ArrayBuffer) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return new Uint8Array(digest);
}

// 对照签名电脑保存的随机口令，只开放发布所需的操作
async function authorized(request: Request) {
  const token = request.headers.get("X-DishPoise-Publisher");
  if (!token || token.length !== credentialLength) {
    return false;
  }
  const bytes = new TextEncoder().encode(token);
  const digest = await sha256(bytes.buffer);
  let text = "";
  for (const byte of digest) {
    text = text + String.fromCharCode(byte);
  }
  return btoa(text) === publisherHash;
}

// 只接受个人主仓库当前公开的正式版本，延迟到达的旧请求不能把清单改回去
async function latestRelease(tag: string) {
  const response = await fetch(latestUrl, {
    headers: { "User-Agent": "DishPoise-Release" },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!response.ok) {
    throw new Error("无法读取发布记录");
  }
  const release = await response.json();
  if (release.tag_name !== tag || release.draft || release.prerelease) {
    throw new Error("正式版本已经变化");
  }
  const assets = release.assets;
  if (!Array.isArray(assets) || assets.length !== 1) {
    throw new Error("发布文件数量不符");
  }
  const file = assets[0];
  const match = apkFormat.exec(file.name);
  if (!match || match[1] !== tag || !/^sha256:[a-f0-9]{64}$/.test(file.digest)) {
    throw new Error("文件名或摘要不符");
  }
  if (!Number.isSafeInteger(file.size) || file.size < 1 || file.size > fileLimit) {
    throw new Error("文件大小不符");
  }
  const asset = { name: String(file.name), digest: String(file.digest), size: Number(file.size) };
  const manifest = { tag_name: tag, body: release.body || "", assets: [asset] };
  return { manifest: manifest, code: Number(match[2]), asset: asset };
}

type Release = Awaited<ReturnType<typeof latestRelease>>;

// 只处理桶根目录里的文件，忽略文件夹和其他用途的对象
async function listFiles(bucket: Bucket) {
  const names: string[] = [];
  let offset = 0;
  while (true) {
    const page = await bucket.list("", { limit: pageSize, offset: offset });
    if (page.error) {
      throw page.error;
    }
    for (const file of page.data) {
      if (file.id) {
        names.push(file.name);
      }
    }
    if (page.data.length < pageSize) {
      return names;
    }
    offset = offset + pageSize;
  }
}

// 直接从正式发布地址下载并核对摘要，签名电脑无需再上传第二份大文件
async function copyPackage(bucket: Bucket, release: Release) {
  const file = release.asset;
  const url = downloadRoot + release.manifest.tag_name + "/" + file.name;
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) {
    throw new Error("安装包下载失败");
  }
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength !== file.size) {
    throw new Error("安装包长度不符");
  }
  const digest = await sha256(bytes);
  let actual = "sha256:";
  for (const byte of digest) {
    actual = actual + byte.toString(16).padStart(2, "0");
  }
  if (actual !== file.digest) {
    throw new Error("摘要不符");
  }
  const result = await bucket.upload(file.name, bytes, {
    contentType: "application/vnd.android.package-archive"
  });
  if (result.error) {
    throw result.error;
  }
}

// 只有电脑从备用地址回读并核对 APK 后才会请求切换清单
async function publishManifest(bucket: Bucket, release: Release) {
  const content = JSON.stringify(release.manifest);
  const bytes = new TextEncoder().encode(content);
  const upload = await bucket.upload(manifestName, bytes.buffer, {
    upsert: true, contentType: "application/json", cacheControl: manifestCacheSeconds
  });
  if (upload.error) {
    throw upload.error;
  }
}

// 同时核对版本号和安装编号，只删除严格早于当前正式版的安装包
function obsolete(name: string, release: Release) {
  const match = apkFormat.exec(name);
  if (!match || Number(match[2]) >= release.code) {
    return false;
  }
  const old = match[1].slice(1).split(".");
  const current = release.manifest.tag_name.slice(1).split(".");
  for (let index = 0; index < current.length; index = index + 1) {
    if (Number(old[index]) !== Number(current[index])) {
      return Number(old[index]) < Number(current[index]);
    }
  }
  return false;
}

// 清理前再读一次线上清单。文件不全、清单过旧或删除失败时停止本轮处理
async function cleanBucket(bucket: Bucket, release: Release, names: string[]) {
  const saved = await bucket.download(manifestName);
  if (saved.error) {
    throw saved.error;
  }
  const manifest = JSON.parse(await saved.data.text());
  const file = release.asset;
  if (manifest.tag_name !== release.manifest.tag_name || manifest.assets.length !== 1) {
    throw new Error("清单尚未切换");
  }
  const current = manifest.assets[0];
  if (current.name !== file.name || current.digest !== file.digest || current.size !== file.size) {
    throw new Error("清单尚未切换");
  }
  const old: string[] = [];
  for (const name of names) {
    if (obsolete(name, release)) {
      old.push(name);
    }
  }
  if (old.length > 0) {
    const removed = await bucket.remove(old);
    if (removed.error || removed.data.length !== old.length) {
      throw new Error("部分旧安装包仍在桶中");
    }
  }
}

// 只接收操作名称和版本标签，从不接收调用方提供的文件路径
async function handle(request: Request) {
  if (request.method !== "POST" || !(await authorized(request))) {
    return Response.json({ ok: false }, { status: 403 });
  }
  let stage = "input";
  try {
    const body = await request.json();
    const tag = body.tag;
    const action = body.action;
    const validTag = typeof tag === "string" && tagFormat.test(tag);
    if (!validTag || !["status", "sync", "promote", "clean"].includes(action)) {
      return Response.json({ ok: false }, { status: 400 });
    }
    const bucket = updateBucket();
    stage = "list";
    const names = await listFiles(bucket);
    if (action !== "status") {
      stage = "release";
      const release = await latestRelease(tag);
      stage = action;
      if (action === "sync") {
        if (!names.includes(release.asset.name)) {
          await copyPackage(bucket, release);
        }
      } else if (!names.includes(release.asset.name)) {
        throw new Error("备用安装包不存在");
      } else if (action === "promote") {
        await publishManifest(bucket, release);
      } else {
        await cleanBucket(bucket, release, names);
      }
    }
    return Response.json({ ok: true, tag: tag, action: action });
  } catch (error) {
    console.error("android-publisher", stage, error instanceof Error && error.name);
    return Response.json({ ok: false, stage: stage }, { status: 502 });
  }
}

Deno.serve(handle);
