import { getDb } from '@/lib/server/db';
import { json, readJson, route } from '@/lib/server/http';
import { readJobLink } from '@/lib/server/jobs';

// D63: reads a job link on this computer. Nothing is saved; the person reviews the details first.
export const POST = route(async request => {
  const body = await readJson(request, 10_000);
  return json(await readJobLink(await getDb(), body?.url));
}, { write: true });
