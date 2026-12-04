// Runs once when the server starts. Creates OBAIRGO_SECRET_KEY in .env.local on the first run (D36).
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { getSecretKey } = await import('./lib/server/secret.js');
  try { await getSecretKey(); } catch (err) { console.error(`[ObairGo] ${err.message}`); }
}
