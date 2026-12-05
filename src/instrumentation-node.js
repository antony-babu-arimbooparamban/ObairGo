import { startBackgroundRefresh } from './lib/server/ai.js';
import { getDb } from './lib/server/db.js';
import { getSecretKey } from './lib/server/secret.js';

// Server start on Node.js: warn about an old Node, create OBAIRGO_SECRET_KEY in .env.local on the first run (D36),
// and check model lists and prices once a day (D59).
export async function registerNode() {
  // package.json asks for Node 22, but `npm run dev` starts on whatever Node the terminal has.
  // On older versions PDF text reading (pdf.js) fails, so say so where the server log shows it.
  const version = process.versions.node;
  if (Number(version.split('.')[0]) < 22) console.warn(`[ObairGo] This server runs on Node ${version}, but ObairGo needs Node 22 or newer (see .nvmrc). Reading text from PDF resumes does not work on this version. Stop the server, run "nvm use", then "npm run dev".`);
  try { await getSecretKey(); } catch (err) { console.error(`[ObairGo] ${err.message}`); }
  // OBAIRGO_DAILY_CHECK=off turns it off (the browser check sets it, so tests send nothing online).
  if (process.env.OBAIRGO_DAILY_CHECK !== 'off') startBackgroundRefresh(getDb);
}
