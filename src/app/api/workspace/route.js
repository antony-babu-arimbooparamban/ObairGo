import { getDb } from '@/lib/server/db';
import { json, readJson, route } from '@/lib/server/http';
import { applySync, loadWorkspace } from '@/lib/server/store';

export const GET = route(async () => json(await loadWorkspace(await getDb())));

// Saves the changes the browser made since its last successful save.
export const POST = route(async request => json(await applySync(await getDb(), await readJson(request))), { write: true });
