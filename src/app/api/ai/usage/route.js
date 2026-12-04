import { setMonthlyLimit, usageSummary } from '@/lib/server/ai';
import { getDb } from '@/lib/server/db';
import { json, readJson, route } from '@/lib/server/http';

// This month's estimated AI spend and the optional monthly limit (D21, D41).
export const GET = route(async () => json(await usageSummary(await getDb())));

export const PUT = route(async request => {
  const db = await getDb();
  const body = await readJson(request, 1_000);
  await setMonthlyLimit(db, body?.limitUsd ?? null);
  return json(await usageSummary(db));
}, { write: true });
