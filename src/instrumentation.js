// Runs once when the server starts. Creates OBAIRGO_SECRET_KEY in .env.local on the first run (D36).
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  // package.json asks for Node 22, but `npm run dev` starts on whatever Node the terminal has.
  // On older versions PDF text reading (pdf.js) fails, so say so where the server log shows it.
  const major = Number(process.versions.node.split('.')[0]);
  if (major < 22) console.warn(`[ObairGo] This server runs on Node ${process.versions.node}, but ObairGo needs Node 22 or newer (see .nvmrc). Reading text from PDF resumes does not work on this version. Stop the server, run "nvm use", then "npm run dev".`);
  const { getSecretKey } = await import('./lib/server/secret.js');
  try { await getSecretKey(); } catch (err) { console.error(`[ObairGo] ${err.message}`); }
}
