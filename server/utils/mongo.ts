import { MongoClient, type Collection, type Db, type ObjectId } from "mongodb";
import config from "../config.ts";
import type { VM } from "../vm/base.ts";

export interface RoomDoc {
  roomId: string;
  creationTime?: Date;
  lastUpdateTime?: Date | null;
  password?: string | null;
  owner?: string | null;
  vanity?: string | null;
  vanityLower?: string | null;
  isChatDisabled?: boolean | null;
  isSubRoom?: boolean | null;
  data?: any;
  roomTitle?: string | null;
  roomDescription?: string | null;
  roomTitleColor?: string | null;
  mediaPath?: string | null;
}

export interface LinkAccountDoc {
  uid: string;
  kind: string;
  accountid: string;
  accountname: string;
  discriminator: string;
}

export interface ActiveUserDoc {
  uid: string;
  lastActiveTime: Date;
}

export interface VBrowserDoc {
  _id?: ObjectId;
  pool: string;
  vmid: string;
  state: "available" | "staging" | "used";
  creationTime: Date;
  heartbeatTime?: Date | null;
  assignTime?: Date | null;
  roomId?: string | null;
  uid?: string | null;
  data?: VM | null;
  retries: number;
  pass?: string | null;
  image?: string | null;
}

const mongoUri =
  config.MONGODB_URI ||
  (config.DATABASE_URL?.startsWith("mongodb") ? config.DATABASE_URL : "");

const offlineMode =
  config.OFFLINE_MODE === "true" || config.OFFLINE_MODE === "1";

let client: MongoClient | undefined = undefined;
let dbPromise: Promise<Db | undefined> | undefined = undefined;

async function ensureIndexes(db: Db): Promise<void> {
  const rooms = db.collection<RoomDoc>("room");
  await rooms.createIndex({ roomId: 1 }, { unique: true });
  await rooms.createIndex(
    { vanityLower: 1 },
    {
      unique: true,
      partialFilterExpression: { vanityLower: { $type: "string" } },
    },
  );
  await rooms.createIndex(
    { owner: 1 },
    { partialFilterExpression: { owner: { $type: "string" } } },
  );
  await rooms.createIndex({ creationTime: 1 });
  await rooms.createIndex({ lastUpdateTime: 1 });

  const linkAccounts = db.collection<LinkAccountDoc>("link_account");
  await linkAccounts.createIndex({ uid: 1, kind: 1 }, { unique: true });

  const activeUsers = db.collection<ActiveUserDoc>("active_user");
  await activeUsers.createIndex({ uid: 1 }, { unique: true });

  const vbrowsers = db.collection<VBrowserDoc>("vbrowser");
  await vbrowsers.createIndex({ pool: 1, vmid: 1 }, { unique: true });
  await vbrowsers.createIndex({ pool: 1, state: 1 });
  await vbrowsers.createIndex({ roomId: 1 });
  await vbrowsers.createIndex({ uid: 1 });
}

const skipRemoteAtlasInOffline =
  offlineMode && mongoUri.startsWith("mongodb+srv://");

if (skipRemoteAtlasInOffline) {
  console.log(
    "[mongo] Skipping remote Atlas URI in OFFLINE_MODE; using in-memory rooms",
  );
} else if (mongoUri) {
  client = new MongoClient(mongoUri, {
    serverSelectionTimeoutMS: offlineMode ? 3000 : 10000,
  });
  dbPromise = client
    .connect()
    .then(async (connected) => {
      const explicitDbName = config.MONGODB_DB_NAME?.trim();
      const uriDbName = connected.options?.dbName;
      const dbName =
        explicitDbName ||
        (uriDbName && uriDbName !== "test" ? uriDbName : "watchparty");
      const db = connected.db(dbName);
      await ensureIndexes(db);
      return db;
    })
    .catch((err) => {
      console.warn(
        "[mongo] Unavailable, continuing without database persistence:",
        err instanceof Error ? err.message : err,
      );
      return undefined;
    });
}

export function isMongoConfigured(): boolean {
  return Boolean(mongoUri && !skipRemoteAtlasInOffline);
}

export async function getMongoDb(): Promise<Db | undefined> {
  if (!dbPromise) {
    return undefined;
  }
  return dbPromise;
}

export async function getRequiredMongoDb(): Promise<Db> {
  const db = await getMongoDb();
  if (!db) {
    throw new Error("mongodb not configured");
  }
  return db;
}

export function getRoomCollection(db: Db): Collection<RoomDoc> {
  return db.collection<RoomDoc>("room");
}

export function getVBrowserCollection(db: Db): Collection<VBrowserDoc> {
  return db.collection<VBrowserDoc>("vbrowser");
}

export function getLinkAccountCollection(db: Db): Collection<LinkAccountDoc> {
  return db.collection<LinkAccountDoc>("link_account");
}

export function getActiveUserCollection(db: Db): Collection<ActiveUserDoc> {
  return db.collection<ActiveUserDoc>("active_user");
}
