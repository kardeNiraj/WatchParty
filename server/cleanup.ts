import { getMongoDb, getRoomCollection } from "./utils/mongo.ts";

cleanupMongo();
setInterval(cleanupMongo, 5 * 60 * 1000);

async function cleanupMongo() {
  const db = await getMongoDb();
  if (!db) {
    return;
  }
  console.time("[CLEANUP]");
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const result = await getRoomCollection(db).deleteMany({
    owner: null,
    $or: [{ lastUpdateTime: { $lt: oneDayAgo } }, { lastUpdateTime: null }],
  });
  console.log("DELETE", result.deletedCount);
  console.timeEnd("[CLEANUP]");
}
