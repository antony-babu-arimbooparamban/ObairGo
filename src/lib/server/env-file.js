import { appendFile, readFile } from 'node:fs/promises';
import path from 'node:path';

// The project's .env.local holds local settings and the secret key. Git ignores it.
export function envFilePath() { return path.join(process.cwd(), '.env.local'); }

// Reads one variable. A later line wins, as when Next.js loads the file.
export async function readEnvValue(file, name) {
  let content;
  try { content = await readFile(file, 'utf8'); } catch (err) { if (err.code === 'ENOENT') return null; throw err; }
  let value = null;
  for (const line of content.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match && match[1] === name) value = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return value;
}

export async function appendEnvValue(file, name, value, comment = '') {
  let prefix = '';
  try { const content = await readFile(file, 'utf8'); if (content && !content.endsWith('\n')) prefix = '\n'; } catch (err) { if (err.code !== 'ENOENT') throw err; }
  // A new file is readable by this user only.
  await appendFile(file, `${prefix}${comment ? `# ${comment}\n` : ''}${name}=${value}\n`, { mode: 0o600 });
}
