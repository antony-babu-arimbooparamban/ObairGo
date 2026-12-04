import { MongoClient } from 'mongodb';
import { randomBytes } from 'node:crypto';
import { ensureIndexes } from '../../src/lib/server/db.js';

// Each test file gets its own throw-away database (obairgo_test_*), dropped at the end.
// Other databases on this MongoDB are never touched.
export async function openTestDb() {
  const client = new MongoClient('mongodb://127.0.0.1:27017', { serverSelectionTimeoutMS: 1500 });
  try { await client.connect(); } catch { return null; }
  const db = client.db(`obairgo_test_${randomBytes(4).toString('hex')}`);
  await ensureIndexes(db);
  return { db, async close() { await db.dropDatabase(); await client.close(); } };
}
