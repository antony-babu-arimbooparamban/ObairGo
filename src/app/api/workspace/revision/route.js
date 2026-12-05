import { getDb } from '@/lib/server/db';
import { json, route } from '@/lib/server/http';
import { workspaceRevision } from '@/lib/server/store';

// A small check the browser polls to see whether Claude (or another tab) saved changes (D79).
export const GET = route(async () => json(await workspaceRevision(await getDb())));
