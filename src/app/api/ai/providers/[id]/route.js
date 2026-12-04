import { aiStatus, connectProvider, disconnectProvider } from '@/lib/server/ai';
import { getDb } from '@/lib/server/db';
import { json, readJson, route } from '@/lib/server/http';

// Tests a pasted key (and saves it, encrypted, when it works) or re-tests the saved key.
export const POST = route(async (request, { params }) => {
  const { id } = await params;
  const db = await getDb();
  const body = await readJson(request, 10_000);
  const result = await connectProvider(db, id, body?.apiKey);
  return json({ ...result, status: await aiStatus(db) });
}, { write: true });

export const DELETE = route(async (_request, { params }) => {
  const { id } = await params;
  const db = await getDb();
  await disconnectProvider(db, id);
  return json({ status: await aiStatus(db) });
});
