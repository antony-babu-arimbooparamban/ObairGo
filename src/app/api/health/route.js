import { databaseHealth } from '@/lib/server/db';
import { json, route } from '@/lib/server/http';

// Whether MongoDB is reachable (D35). Used by the setup screen and the Connectors page.
export const GET = route(async () => json({ database: await databaseHealth() }));
