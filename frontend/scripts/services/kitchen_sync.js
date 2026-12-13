/* 服务端用版本号判断需要下发的块，账号仍由 Supabase 会话核对 */
function createKitchenApi(client) {
  /* 旧缓存没有分块版本时请求完整内容，避免漏掉第一次升级前的变动 */
  async function read(owner, cache) {
    var known = 0;
    if (cache.format === KITCHEN_FORMAT) {
      known = cache.revision;
    }
    var result = await client.rpc("kitchen_delta", { p_owner: owner, p_known: known });
    if (result.error) {
      throw result.error;
    }
    return readKitchenResponse(cache, known, result.data);
  }

  /* 每次提交只包含变化的块和失效块的编号，冲突时由上层重新合并 */
  async function write(owner, revision, plan) {
    var result = await client.rpc("kitchen_delta", {
      p_owner: owner,
      p_known: revision,
      p_put: plan.put,
      p_remove: plan.remove
    });
    if (result.error) {
      throw result.error;
    }
    if (!result.data) {
      throw new Error("format");
    }
    if (result.data.conflict) {
      return null;
    }
    if (result.data.revision !== revision + 1 || !validCloudSize(result.data.bytes)) {
      throw new Error("format");
    }
    return result.data;
  }

  return { read: read, write: write };
}

/* 无论是读取还是写入，服务端返回的占用量都必须在账号额度内 */
function validCloudSize(bytes) {
  return Number.isSafeInteger(bytes) && bytes >= 0 && bytes <= KITCHEN_SYNC.maxBytes;
}

/* 服务端只返回比本机更新的块。旧格式原样读取，确认身份和版本后再升级 */
function readKitchenResponse(cache, known, response) {
  if (!response || !validCloudSize(response.bytes)) {
    throw new Error("format");
  }
  var revision = response.revision;
  if (!Number.isSafeInteger(revision) || revision < cache.revision) {
    throw new Error("format");
  }
  if (response.legacy) {
    if (!validKitchen(response.legacy)) {
      throw new Error("format");
    }
    return { kitchen: response.legacy, revision: revision, bytes: response.bytes, legacy: true };
  }
  if (revision === 0) {
    return { kitchen: emptyKitchen(), revision: 0, bytes: 0 };
  }
  if (revision === known) {
    return { kitchen: cache.base, revision: revision, bytes: response.bytes, unchanged: true };
  }
  var blocks = {};
  if (known) {
    blocks = packKitchen(cache.base);
  }
  blocks = rebuildKitchenBlocks(blocks, response);
  var kitchen = unpackKitchen(blocks);
  return { kitchen: kitchen, revision: revision, bytes: response.bytes, blocks: blocks };
}

/*
 * 同步当前账号的厨房，返回页面要显示的处理结果
 * 用户的冲突选择只对刚看过的云端版本有效。若另一台设备又保存过，需要重新比较
 * 每次等待网络后都检查会话，防止退出或切换账号后把旧结果显示给下一位用户
 */
async function syncKitchenSession(session, choice) {
  for (var attempt = 0; attempt < KITCHEN_SYNC.attempts; attempt = attempt + 1) {
    var cloud = await session.api.read(session.owner, session.cache);
    if (session !== activeKitchen || session.cache.paused) {
      return "已暂停同步";
    }
    var cache = session.cache;
    var local = kitchenForCloud(cache.local);
    if (cloud.unchanged && sameKitchenValue(local, cache.base) && cache.cloudBytes === cloud.bytes) {
      return "已同步 · " + new Date().toTimeString().slice(0, 5);
    }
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
      if (decision.extraConflict) {
        return "两端同时修改了" + decision.extraConflict + "，请选择保留哪一端的改动";
      }
      return "两端修改了同一项口味，请选择保留哪一端的改动";
    }
    session.conflictRevision = null;
    var confirmed = await saveKitchenChanges(session, cloud, merged);
    if (session !== activeKitchen) {
      return "";
    }
    if (confirmed) {
      return commitKitchenSync(session, cache, merged, confirmed, decision);
    }
  }
  return "另一台设备也在保存，请稍后再同步";
}

/* 首次转换先验证旧云端内容可以完整还原，其他情况只发送有变动的块 */
async function saveKitchenChanges(session, cloud, merged) {
  if (cloud.legacy) {
    var roundTrip = unpackKitchen(packKitchen(cloud.kitchen));
    if (!sameKitchenValue(roundTrip, cloud.kitchen)) {
      throw new Error("format");
    }
  } else if (sameKitchenValue(merged, cloud.kitchen)) {
    return cloud;
  }
  if (cloud.unchanged) {
    cloud.blocks = packKitchen(cloud.kitchen);
  }
  var plan = planKitchenWrite(cloud, merged);
  if (!Object.keys(plan.put).length && !plan.remove.length) {
    cloud.pending = plan.pending;
    return cloud;
  }
  var result = await session.api.write(session.owner, cloud.revision, plan);
  if (!result) {
    return null;
  }
  return {
    revision: result.revision,
    bytes: result.bytes,
    kitchen: plan.target,
    pending: plan.pending
  };
}

/* 区分服务器确认的数据和手机上待同步的数据。请求期间的新修改留给下一轮 */
function commitKitchenSync(session, sent, merged, confirmed, decision) {
  var current = session.cache;
  var next = Object.assign({}, current);
  next.base = confirmed.kitchen;
  next.revision = confirmed.revision;
  next.cloudBytes = confirmed.bytes;
  next.format = KITCHEN_FORMAT;
  var result = merged;
  if (current !== sent) {
    var before = kitchenForCloud(sent.local);
    var latest = kitchenForCloud(current.local);
    decision.choice = "local";
    result = mergeKitchen(before, latest, merged, decision);
  }
  next.local = restoreKitchenPhotos(result, current.local, decision);
  if (!sameKitchenValue(next, current) && !storeKitchen(session, next)) {
    throw new Error("space");
  }
  if (!sameKitchenValue(current.local, next.local)) {
    session.render();
  }
  if (confirmed.pending && confirmed.pending.length) {
    return "空间不足，" + confirmed.pending.join("、") + "的改动仅存本机";
  }
  if (decision.copied) {
    return "两端都改过同一道菜，已另存本机副本";
  }
  return "已同步 · " + new Date().toTimeString().slice(0, 5);
}
