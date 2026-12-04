import { MongoClient } from 'mongodb';

// D33/D35: ObairGo needs MongoDB on this computer. MONGODB_URI in .env.local can point to another local database.
export const DEFAULT_MONGODB_URI = 'mongodb://127.0.0.1:27017/obairgo';

export class DatabaseUnavailableError extends Error {
  constructor(cause) { super('MongoDB is not reachable.', { cause }); this.name = 'DatabaseUnavailableError'; }
}
export class DatabaseConfigError extends Error {}

// Accepts a MongoDB URI only when it points to this computer and names a database.
export function localMongoTarget(value) {
  if (typeof value !== 'string' || value.length > 500) return null;
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== 'mongodb:' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname.toLowerCase())) return null;
  const dbName = decodeURIComponent(url.pathname.slice(1));
  if (!/^[A-Za-z0-9_-]{1,63}$/.test(dbName)) return null;
  return { uri: value, dbName, display: `mongodb://${url.host}/${dbName}` };
}

export function mongoTarget() {
  const target = localMongoTarget(process.env.MONGODB_URI || DEFAULT_MONGODB_URI);
  if (!target) throw new DatabaseConfigError('MONGODB_URI in .env.local must point to MongoDB on this computer, for example mongodb://127.0.0.1:27017/obairgo.');
  return target;
}

const unavailableNames = new Set(['MongoServerSelectionError', 'MongoNetworkError', 'MongoNetworkTimeoutError', 'MongoTopologyClosedError', 'MongoNotConnectedError']);
export function isDatabaseUnavailable(err) { return err instanceof DatabaseUnavailableError || unavailableNames.has(err?.name); }

export async function ensureIndexes(db) {
  await Promise.all([
    db.collection('documents').createIndex({ jobId: 1 }),
    db.collection('usage').createIndex({ month: 1, task: 1 }),
  ]);
}

// One client per server process, kept across hot reloads in development.
export async function getDb() {
  const target = mongoTarget();
  const cache = (globalThis.__obairgoMongo ??= {});
  if (cache.uri !== target.uri) {
    cache.client?.close().catch(() => {});
    Object.assign(cache, { uri: target.uri, client: null, promise: null });
  }
  if (!cache.promise) {
    const client = new MongoClient(target.uri, { serverSelectionTimeoutMS: 2500, appName: 'ObairGo' });
    cache.promise = client.connect()
      .then(async connected => { cache.client = connected; await ensureIndexes(connected.db(target.dbName)); return connected; })
      .catch(err => { cache.promise = null; client.close().catch(() => {}); throw new DatabaseUnavailableError(err); });
  }
  return (await cache.promise).db(target.dbName);
}

export async function databaseHealth() {
  let target;
  try { target = mongoTarget(); } catch (err) { return { status: 'misconfigured', message: err.message }; }
  try { const db = await getDb(); await db.command({ ping: 1 }); return { status: 'connected', uri: target.display }; }
  catch (err) { if (isDatabaseUnavailable(err)) return { status: 'unavailable', uri: target.display }; throw err; }
}
