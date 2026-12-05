import { aiStatus, updateAiChoices } from '@/lib/server/ai';
import { getDb } from '@/lib/server/db';
import { json, readJson, route } from '@/lib/server/http';

// Provider status, the model for each task, your own prices and notices (D53–D62). Keys are never returned.
export const GET = route(async () => json(await aiStatus(await getDb())));

export const PATCH = route(async request => {
  const db = await getDb();
  await updateAiChoices(db, await readJson(request, 100_000));
  return json(await aiStatus(db));
}, { write: true });
