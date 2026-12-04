import { getDb } from '@/lib/server/db';
import { json, readJson, route } from '@/lib/server/http';
import { rewriteSummary } from '@/lib/server/profile-ai';

// D50: a new professional summary written by the writing model. Nothing is saved; the user chooses.
export const POST = route(async request => {
  const body = await readJson(request, 300_000);
  return json(await rewriteSummary(await getDb(), body?.profile));
}, { write: true });
