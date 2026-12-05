import { getDb } from '@/lib/server/db';
import { json, readJson, route } from '@/lib/server/http';
import { generateDocuments } from '@/lib/server/jobs';

// D68: the writing model writes the tailored resume, cover letter and email (or one of them) from the saved profile.
export const POST = route(async request => {
  const body = await readJson(request, 300_000);
  return json(await generateDocuments(await getDb(), body));
}, { write: true });
