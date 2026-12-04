import { DatabaseConfigError, isDatabaseUnavailable } from './db.js';
import { SecretKeyError } from './secret.js';

export class HttpError extends Error {
  constructor(status, message, code = '') { super(message); this.status = status; this.code = code; }
}

export function json(data, status = 200) { return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } }); }

const localHost = host => ['localhost', '127.0.0.1', '[::1]'].includes(host) || host.endsWith('.localhost');
function hostnameOf(host) { return host.toLowerCase().replace(/:\d+$/, ''); }

// The API answers only this app on this computer. Checking Host stops DNS-rebinding pages,
// checking Origin and requiring JSON stops other websites from sending requests in the background.
export function guard(request, write, accept = ['application/json']) {
  const host = request.headers.get('host') || '';
  if (!localHost(hostnameOf(host))) return json({ error: 'The ObairGo API only answers on this computer.' }, 403);
  const origin = request.headers.get('origin');
  if (origin && origin !== 'null') {
    let originHost = '';
    try { originHost = new URL(origin).host; } catch { /* rejected below */ }
    if (originHost.toLowerCase() !== host.toLowerCase()) return json({ error: 'Requests from other websites are not allowed.' }, 403);
  } else if (origin === 'null') return json({ error: 'Requests from other websites are not allowed.' }, 403);
  const type = (request.headers.get('content-type') || '').toLowerCase();
  if (write && !accept.some(a => type.startsWith(a))) return json({ error: accept.includes('application/json') ? 'Send JSON.' : 'Send the file as a form upload.' }, 415);
  return null;
}

export async function readJson(request, maxBytes = 5_000_000) {
  const body = await request.text();
  if (Buffer.byteLength(body) > maxBytes) throw new HttpError(413, 'This request is too large.');
  try { return JSON.parse(body); } catch { throw new HttpError(400, 'The request is not valid JSON.'); }
}

// `accept` lists the content types a write may use; only the resume upload takes multipart/form-data.
export function route(handler, { write = false, accept } = {}) {
  return async (request, context) => {
    const blocked = guard(request, write, accept);
    if (blocked) return blocked;
    try { return await handler(request, context); }
    catch (err) {
      if (err instanceof HttpError) return json({ error: err.message, code: err.code || undefined }, err.status);
      if (isDatabaseUnavailable(err)) return json({ error: 'MongoDB is not reachable. Start MongoDB, then try again.', code: 'database-unavailable' }, 503);
      if (err instanceof DatabaseConfigError) return json({ error: err.message, code: 'database-misconfigured' }, 503);
      if (err instanceof SecretKeyError) return json({ error: err.message, code: 'secret-key' }, 500);
      console.error('[ObairGo API]', err);
      return json({ error: 'Something went wrong on the local server. Check the terminal running ObairGo.' }, 500);
    }
  };
}
