import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { decryptSecret, encryptSecret, getSecretKey, keyHint, SECRET_NAME } from '../src/lib/server/secret.js';

const key = randomBytes(32);
test('API keys round-trip through AES-256-GCM and the stored record holds no plain key', () => {
  const box = encryptSecret('sk-ant-test-1234567890abcd', key, 'anthropic');
  assert.ok(!JSON.stringify(box).includes('sk-ant'));
  assert.equal(decryptSecret(box, key, 'anthropic'), 'sk-ant-test-1234567890abcd');
  assert.notEqual(encryptSecret('same', key).iv, encryptSecret('same', key).iv);
});
test('a key encrypted for one provider, a changed secret key or tampered data cannot be read', () => {
  const box = encryptSecret('sk-test-value-123456789', key, 'openai');
  assert.throws(() => decryptSecret(box, key, 'anthropic'), /could not be decrypted/);
  assert.throws(() => decryptSecret(box, randomBytes(32), 'openai'), /different OBAIRGO_SECRET_KEY/);
  const data = Buffer.from(box.data, 'base64'); data[0] ^= 1;
  assert.throws(() => decryptSecret({ ...box, data: data.toString('base64') }, key, 'openai'), /could not be decrypted/);
});
test('the secret key is created once in .env.local, kept private, and reused', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'obairgo-'));
  const file = path.join(dir, '.env.local');
  await writeFile(file, 'MONGODB_URI=mongodb://127.0.0.1:27017/obairgo');
  const env = {};
  const first = await getSecretKey({ file, env });
  assert.equal(first.length, 32);
  const content = await readFile(file, 'utf8');
  assert.ok(content.startsWith('MONGODB_URI=mongodb://127.0.0.1:27017/obairgo\n# ObairGo'));
  assert.equal(content.match(new RegExp(`${SECRET_NAME}=`, 'g')).length, 1);
  assert.deepEqual(await getSecretKey({ file, env: {} }), first);
  assert.equal(env[SECRET_NAME], first.toString('base64'));
  const fresh = path.join(dir, 'new.env');
  await getSecretKey({ file: fresh, env: {} });
  assert.equal((await stat(fresh)).mode & 0o777, 0o600);
  await assert.rejects(getSecretKey({ file, env: { [SECRET_NAME]: 'too-short' } }), /not a valid key/);
});
test('the interface sees only the last four characters of a key', () => {
  assert.equal(keyHint('sk-ant-api03-abcdefghijklmnop'), '••••mnop');
});
