import { getDb } from '@/lib/server/db';
import { json, readJson, route } from '@/lib/server/http';
import { importWorkspace } from '@/lib/server/store';

// D37: moves the browser's earlier data into an empty database, once.
export const POST = route(async request => {
  const body = await readJson(request, 25_000_000);
  const imported = await importWorkspace(await getDb(), body?.workspace);
  return json({ imported }, imported ? 200 : 409);
}, { write: true });
