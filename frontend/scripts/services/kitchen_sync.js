/* 复用已登录的 Supabase 客户端，所有读写都限定当前账号 */
function createKitchenApi(client) {
  /* 只有云端版本不同才下载整份内容 */
  async function read(owner, cache) {
    var table = client.from(KITCHEN_SYNC.table);
    var query = table.select("revision,kitchen").eq("owner_id", owner);
    var result = await query.neq("revision", cache.revision).maybeSingle();
    if (result.error) {
      throw result.error;
    }
    if (!result.data) {
      return { revision: cache.revision, kitchen: cache.base };
    }
    if (!validKitchen(result.data.kitchen)) {
      throw new Error("format");
    }
    return result.data;
  }

  /* 首次保存用插入，之后仅当服务器版本仍与刚才读取的一致才写入 */
  async function write(owner, revision, kitchen) {
    var bytes = new TextEncoder().encode(JSON.stringify(kitchen)).length;
    if (bytes > KITCHEN_SYNC.maxBytes) {
      throw new Error("size");
    }
    var table = client.from(KITCHEN_SYNC.table);
    var row = { revision: revision + 1, kitchen: kitchen };
    var query;
    if (!revision) {
      row.owner_id = owner;
      query = table.insert(row);
    } else {
      query = table.update(row).eq("owner_id", owner);
      query = query.eq("revision", revision);
    }
    var result = await query.select("revision").maybeSingle();
    if (result.error) {
      if (result.error.code === "23505") {
        return false;
      }
      throw result.error;
    }
    return Boolean(result.data);
  }

  return { read: read, write: write };
}

/* 当服务端版本变化时，重新读入双方改动再合并，避免后保存的整份覆盖 */
async function syncKitchenSession(session, choice) {
  for (var attempt = 0; attempt < KITCHEN_SYNC.attempts; attempt = attempt + 1) {
    var cache = session.cache;
    var cloud = await session.api.read(session.owner, cache);
    if (session !== activeKitchen || session.cache.paused) {
      return "已暂停同步";
    }
    cache = session.cache;
    var local = kitchenForCloud(cache.local);
    var decision = { choice: choice, needsChoice: false, copied: false };
    if (cloud.revision !== session.conflictRevision) {
      decision.choice = "";
    }
    var merged = mergeKitchen(cache.base, local, cloud.kitchen, decision);
    if (!validKitchen(merged)) {
      throw new Error("format");
    }
    if (decision.needsChoice) {
      session.conflictRevision = cloud.revision;
      return "两端修改了同一项口味，请选择保留哪一端的改动";
    }
    session.conflictRevision = null;
    var revision = cloud.revision;
    if (revision === cache.revision && sameKitchenValue(merged, cache.base)) {
      return "已同步 · " + new Date().toTimeString().slice(0, 5);
    }
    if (!sameKitchenValue(merged, cloud.kitchen)) {
      var updated = await session.api.write(session.owner, revision, merged);
      if (session !== activeKitchen) {
        return "";
      }
      if (!updated) {
        continue;
      }
      revision = revision + 1;
    }
    return commitKitchenSync(session, cache, merged, revision, decision);
  }
  return "另一台设备也在保存，请稍后再同步";
}

/* 请求期间新增的操作同样要保留，下一轮再把它们送到云端 */
function commitKitchenSync(session, sent, merged, revision, decision) {
  var current = session.cache;
  var next = Object.assign({}, current);
  next.base = merged;
  next.revision = revision;
  var result = merged;
  if (current !== sent) {
    var before = kitchenForCloud(sent.local);
    var latest = kitchenForCloud(current.local);
    decision.choice = "local";
    result = mergeKitchen(before, latest, merged, decision);
  }
  next.local = restoreKitchenPhotos(result, current.local, decision);
  if (!storeKitchen(session, next)) {
    throw new Error("space");
  }
  if (!sameKitchenValue(current.local, next.local)) {
    session.render();
  }
  if (decision.copied) {
    return "两端都改过同一道菜，已另存本机副本";
  }
  return "已同步 · " + new Date().toTimeString().slice(0, 5);
}
