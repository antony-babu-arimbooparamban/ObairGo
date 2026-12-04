import { getDb } from '@/lib/server/db';
import { json, readJson, route } from '@/lib/server/http';
import { getResume, publicResume, settleDraft } from '@/lib/server/resume';

// Marks the resume draft as applied (the profile was saved with it) or dismissed (D47).
export const POST = route(async request => {
  const body = await readJson(request, 1000);
  const db = await getDb();
  await settleDraft(db, body?.action);
  return json({ resume: publicResume(await getResume(db)) });
}, { write: true });
