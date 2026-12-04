import { getDb } from '@/lib/server/db';
import { json, readJson, route } from '@/lib/server/http';
import { parseResume, publicResume } from '@/lib/server/resume';

// Reads the uploaded resume with the reading model and returns the profile draft (D22, D46, D48).
export const POST = route(async request => {
  await readJson(request, 1000);
  const result = await parseResume(await getDb());
  return json({ resume: publicResume(result.resume), draft: result.draft, reused: result.reused, costUsd: result.costUsd ?? null, limit: result.limit ?? null });
}, { write: true });
