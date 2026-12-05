import { getDb } from '@/lib/server/db';
import { json, route } from '@/lib/server/http';
import { readMcpStatus } from '@/lib/server/mcp-status';

// Whether Claude Desktop has used ObairGo, is running it now, and what it did last (D79).
export const GET = route(async () => json(await readMcpStatus(await getDb())));
