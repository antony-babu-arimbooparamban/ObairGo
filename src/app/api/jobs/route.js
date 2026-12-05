import { getDb } from '@/lib/server/db';
import { json, route } from '@/lib/server/http';
import { jobCosts } from '@/lib/server/jobs';

// What reading a link, analyzing a job and writing its files cost with the models chosen now (D64, D68). Nothing is sent.
export const GET = route(async () => json(await jobCosts(await getDb())));
