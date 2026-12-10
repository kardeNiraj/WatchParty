import type { AssignedVM } from "../vm/base.ts";
import {
  getMongoDb,
  getRoomCollection,
  getVBrowserCollection,
} from "./mongo.ts";
import os from "node:os";
import { getRedisCountDay, getRedisCountDayDistinct, redis } from "./redis.ts";
import config from "../config.ts";
import { apps } from "../ecosystem.config.js";

export async function getStats() {
  const now = Date.now();

  let currentUsers = 0;
  let currentVideoChat = 0;

  // Render each shard metrics as its own object
  const shardMetrics: Record<string, ShardMetric> = {};
  const shardKeys = new Set(
    apps.map((app) => `shardMetrics:${app.env?.SHARD ?? 0}`),
  );
  for (let key of shardKeys) {
    const resp2 = await redis?.get(key);
    if (resp2) {
      shardMetrics[key] = JSON.parse(resp2);
      currentUsers += shardMetrics[key].users;
      currentVideoChat += shardMetrics[key].videoChat ?? 0;
    }
  }

  // Count these from MongoDB data
  let currentHttp = 0;
  let currentScreenShare = 0;
  let currentFileShare = 0;
  const currentRoomSizes: Record<string, number> = {};

  const db = await getMongoDb();
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const recentRooms = db
    ? await getRoomCollection(db)
        .find(
          {
            lastUpdateTime: { $gt: sevenDaysAgo },
            "data.video": { $exists: true, $type: "string", $ne: "" },
          },
          {
            projection: {
              roomId: 1,
              creationTime: 1,
              lastUpdateTime: 1,
              vanity: 1,
              isSubRoom: 1,
              roomTitle: 1,
              roomDescription: 1,
              mediaPath: 1,
              owner: 1,
              password: 1,
              "data.video": 1,
              "data.videoTS": 1,
              "data.vBrowser": 1,
              "data.creator": 1,
              "data.lock": 1,
            },
          },
        )
        .sort({ creationTime: -1 })
        .toArray()
    : [];
  const currentRoomData = await Promise.all(
    recentRooms.map(async (dbRoom) => {
      const vBrowser = dbRoom.data?.vBrowser as AssignedVM | undefined;
      const rosterLength = Number(
        await redis?.get(`roomCounts:${dbRoom.roomId}`),
      );
      let roster = [];
      if (rosterLength) {
        currentRoomSizes[rosterLength] =
          (currentRoomSizes[rosterLength] ?? 0) + 1;
        const resp = await redis?.get(`roomRosters:${dbRoom.roomId}`);
        if (resp) {
          roster = JSON.parse(resp);
        }
      }
      const obj = {
        roomId: dbRoom.roomId,
        video: dbRoom.data?.video || undefined,
        videoTS: dbRoom.data?.videoTS || undefined,
        creationTime: dbRoom.creationTime || undefined,
        lastUpdateTime: dbRoom.lastUpdateTime || undefined,
        vanity: dbRoom.vanity || undefined,
        isSubRoom: dbRoom.isSubRoom || undefined,
        owner: dbRoom.owner || undefined,
        password: dbRoom.password || undefined,
        roomTitle: dbRoom.roomTitle || undefined,
        roomDescription: dbRoom.roomDescription || undefined,
        mediaPath: dbRoom.mediaPath || undefined,
        vBrowser,
        vBrowserElapsed: vBrowser?.assignTime && now - vBrowser?.assignTime,
        lock: dbRoom.data?.lock || undefined,
        creator: dbRoom.data?.creator || undefined,
        rosterLength,
        roster,
      };
      if (obj.video?.startsWith("http") && rosterLength) {
        currentHttp += 1;
      }
      if (obj.video?.startsWith("screenshare://") && rosterLength) {
        currentScreenShare += 1;
      }
      if (obj.video?.startsWith("fileshare://") && rosterLength) {
        currentFileShare += 1;
      }
      return obj;
    }),
  );
  // Singleton stats below (same for all shards)
  const vbrowsers = db ? getVBrowserCollection(db) : undefined;
  const roomsCol = db ? getRoomCollection(db) : undefined;
  const [
    currentVBrowser,
    currentVBrowserLarge,
    dbStats,
    numPermaRooms,
    numAllRooms,
  ] = await Promise.all([
    vbrowsers ? vbrowsers.countDocuments({ state: "used" }) : 0,
    vbrowsers
      ? vbrowsers.countDocuments({ state: "used", pool: /Large/ })
      : 0,
    db ? db.stats().catch(() => null) : null,
    roomsCol ? roomsCol.countDocuments({ owner: { $ne: null } }) : 0,
    roomsCol ? roomsCol.countDocuments({}) : 0,
  ]);
  const cpuUsage = os.loadavg()[1] * 100;
  const redisUsage = Number(
    (await redis?.info())
      ?.split("\n")
      .find((line) => line.startsWith("used_memory:"))
      ?.split(":")[1]
      .trim(),
  );
  const mongoUsage = Number(
    (dbStats?.dataSize ?? 0) + (dbStats?.indexSize ?? 0),
  );
  const discordBotWatch = await getRedisCountDay("discordBotWatch");
  const createRoomErrors = await getRedisCountDay("createRoomError");
  const deleteAccounts = await getRedisCountDay("deleteAccount");
  const chatMessages = await getRedisCountDay("chatMessages");
  const addReactions = await getRedisCountDay("addReaction");
  const hetznerApiRemaining = Number(await redis?.get("hetznerApiRemaining"));
  const vBrowserStarts = await getRedisCountDay("vBrowserStarts");
  const vBrowserLaunches = await getRedisCountDay("vBrowserLaunches");
  const vBrowserFails = await getRedisCountDay("vBrowserFails");
  const vBrowserStagingFails = await getRedisCountDay("vBrowserStagingFails");
  const vBrowserReimages = await getRedisCountDay("vBrowserReimage");
  const vBrowserCleanups = await getRedisCountDay("vBrowserCleanup");
  const vBrowserStopTimeout = await getRedisCountDay(
    "vBrowserTerminateTimeout",
  );
  const vBrowserStopEmpty = await getRedisCountDay("vBrowserTerminateEmpty");
  const vBrowserStopManual = await getRedisCountDay("vBrowserTerminateManual");
  const vBrowserStartMS = await redis?.lrange("vBrowserStartMS", 0, -1);
  const vBrowserStageRetries = await redis?.lrange(
    "vBrowserStageRetries",
    0,
    -1,
  );
  const vBrowserStageFails = await redis?.lrange("vBrowserStageFails", 0, -1);
  const vBrowserSessionMS = await redis?.lrange("vBrowserSessionMS", 0, -1);
  // const vBrowserVMLifetime = await redis?.lrange('vBrowserVMLifetime', 0, -1);
  const urlStarts = await getRedisCountDay("urlStarts");
  const streamStarts = await getRedisCountDay("streamStarts");
  const playlistAdds = await getRedisCountDay("playlistAdds");
  const screenShareStarts = await getRedisCountDay("screenShareStarts");
  const fileShareStarts = await getRedisCountDay("fileShareStarts");
  const directFileShareStarts = await getRedisCountDay("directFileShareStarts");
  const hlsRelayStarts = await getRedisCountDay("hlsRelayStarts");
  const videoChatStarts = await getRedisCountDay("videoChatStarts");
  const connectStarts = await getRedisCountDay("connectStarts");
  const connectStartsDistinct = await getRedisCountDayDistinct(
    "connectStartsDistinct",
  );
  const subUploads = await getRedisCountDay("subUploads");
  const subDownloadsOS = await getRedisCountDay("subDownloadsOS");
  const subSearchesOS = await getRedisCountDay("subSearchesOS");
  const youtubeSearch = await getRedisCountDay("youtubeSearch");
  const vBrowserClientIDsCard = await redis?.zcard("vBrowserClientIDs");
  const vBrowserUIDsCard = await redis?.zcard("vBrowserUIDs");
  const createRoomPreloads = await getRedisCountDay("createRoomPreload");

  const vBrowserClientIDs = altArrayToObject(
    await redis?.zrevrangebyscore(
      "vBrowserClientIDs",
      "+inf",
      "0",
      "WITHSCORES",
      "LIMIT",
      0,
      20,
    ),
  );
  const vBrowserUIDs = altArrayToObject(
    await redis?.zrevrangebyscore(
      "vBrowserUIDs",
      "+inf",
      "0",
      "WITHSCORES",
      "LIMIT",
      0,
      20,
    ),
  );
  const vBrowserClientIDMinutes = altArrayToObject(
    await redis?.zrevrangebyscore(
      "vBrowserClientIDMinutes",
      "+inf",
      "0",
      "WITHSCORES",
      "LIMIT",
      0,
      20,
    ),
  );
  const vBrowserUIDMinutes = altArrayToObject(
    await redis?.zrevrangebyscore(
      "vBrowserUIDMinutes",
      "+inf",
      "0",
      "WITHSCORES",
      "LIMIT",
      0,
      20,
    ),
  );

  // Fetch VM stats from vmworker
  const resp = await fetch(
    "http://localhost:" + config.VMWORKER_PORT + "/stats",
  );
  const vmManagerStats = await resp.json();

  return {
    ...shardMetrics,
    currentRoomSizes,
    counts: {
      currentUsers,
      currentVideoChat,
      currentVBrowser,
      currentVBrowserLarge,
      currentHttp,
      currentScreenShare,
      currentFileShare,
      cpuUsage,
      redisUsage,
      mongoUsage,
      numPermaRooms,
      numAllRooms,
      discordBotWatch,
      createRoomErrors,
      createRoomPreloads,
      deleteAccounts,
      chatMessages,
      addReactions,
      urlStarts,
      streamStarts,
      playlistAdds,
      screenShareStarts,
      fileShareStarts,
      directFileShareStarts,
      hlsRelayStarts,
      subUploads,
      subDownloadsOS,
      subSearchesOS,
      youtubeSearch,
      videoChatStarts,
      connectStarts,
      connectStartsDistinct,
      hetznerApiRemaining,
      vBrowserStarts,
      vBrowserLaunches,
      vBrowserFails,
      vBrowserStagingFails,
      vBrowserReimages,
      vBrowserCleanups,
      vBrowserStopManual,
      vBrowserStopEmpty,
      vBrowserStopTimeout,
      vBrowserClientIDsCard,
      vBrowserUIDsCard,
    },
    // Stats object from vmWorker (render as JSON)
    vmManagerStats,
    // Array of room data (render as JSON)
    currentRoomData,
    // Arrays of last values (render as one column table)
    vBrowserStartMS,
    vBrowserStageRetries,
    vBrowserStageFails,
    vBrowserSessionMS,
    // Maps of vbrowser users
    vBrowserClientIDs,
    vBrowserClientIDMinutes,
    vBrowserUIDs,
    vBrowserUIDMinutes,
  };
}

function altArrayToObject(arr: string[] | undefined) {
  const result: Record<string, number> = {};
  if (!arr) {
    return result;
  }
  for (let i = 0; i < arr.length; i += 2) {
    const k = arr[i];
    const v = arr[i + 1];
    result[k] = Number(v);
  }
  return result;
}
