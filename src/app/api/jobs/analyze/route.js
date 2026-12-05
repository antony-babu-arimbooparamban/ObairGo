import { getDb } from '@/lib/server/db';
import { json, readJson, route } from '@/lib/server/http';
import { analyzeJob } from '@/lib/server/jobs';

// D65: the reading model lists the job's keywords. Only the job post is sent, not the profile;
// the browser checks the profile against the keywords itself.
export const POST = route(async request => {
  const body = await readJson(request, 200_000);
  return json(await analyzeJob(await getDb(), body?.job));
}, { write: true });
