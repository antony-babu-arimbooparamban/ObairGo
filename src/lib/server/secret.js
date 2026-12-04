import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { appendEnvValue, envFilePath, readEnvValue } from './env-file.js';

// D20/D36: API keys are encrypted with AES-256-GCM. The 32-byte key lives in .env.local as OBAIRGO_SECRET_KEY
// and is created on the first run when it is missing.
export const SECRET_NAME = 'OBAIRGO_SECRET_KEY';
const COMMENT = 'ObairGo encrypts saved API keys with this value. Keep it private and back it up; if it is lost, paste your API keys again.';

export class SecretKeyError extends Error {}

function parseKey(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const key = Buffer.from(value.trim(), 'base64');
  return key.length === 32 ? key : null;
}

let cached = null;
export async function getSecretKey({ file = envFilePath(), env = process.env } = {}) {
  if (cached && env === process.env && cached.value === env[SECRET_NAME]) return cached.key;
  let key = parseKey(env[SECRET_NAME]);
  if (!key && env[SECRET_NAME]) throw new SecretKeyError(`${SECRET_NAME} in .env.local is not a valid key. Remove the line to create a new one, then paste your API keys again.`);
  if (!key) {
    const stored = await readEnvValue(file, SECRET_NAME);
    key = parseKey(stored);
    if (!key && stored) throw new SecretKeyError(`${SECRET_NAME} in .env.local is not a valid key. Remove the line to create a new one, then paste your API keys again.`);
  }
  if (!key) {
    await appendEnvValue(file, SECRET_NAME, randomBytes(32).toString('base64'), COMMENT);
    key = parseKey(await readEnvValue(file, SECRET_NAME));
    if (!key) throw new SecretKeyError(`Could not create ${SECRET_NAME} in .env.local.`);
  }
  env[SECRET_NAME] = key.toString('base64');
  if (env === process.env) cached = { key, value: env[SECRET_NAME] };
  return key;
}

// Identifies which secret key encrypted a value without revealing it.
export function keyFingerprint(key) { return createHash('sha256').update(key).digest('hex').slice(0, 12); }

// `context` (for example the provider id) is bound to the ciphertext, so a value cannot be moved to another provider.
export function encryptSecret(plain, key, context = '') {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(context));
  const data = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  return { v: 1, iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: data.toString('base64'), fp: keyFingerprint(key) };
}

export function decryptSecret(box, key, context = '') {
  if (!box || box.v !== 1) throw new SecretKeyError('The saved key is missing or damaged. Paste it again.');
  if (box.fp !== keyFingerprint(key)) throw new SecretKeyError(`The saved key was encrypted with a different ${SECRET_NAME}. Paste the API key again.`);
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(box.iv, 'base64'));
    decipher.setAAD(Buffer.from(context));
    decipher.setAuthTag(Buffer.from(box.tag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(box.data, 'base64')), decipher.final()]).toString('utf8');
  } catch { throw new SecretKeyError('The saved key could not be decrypted. Paste the API key again.'); }
}

// Shown in the interface instead of the key: the last four characters only.
export function keyHint(apiKey) { return apiKey.length > 8 ? `••••${apiKey.slice(-4)}` : '••••'; }
