// Calls the local ObairGo API from the browser.
export class ApiError extends Error {
  constructor(message, status = 0, code = '') { super(message); this.status = status; this.code = code; }
}

// `form` sends FormData (the resume upload); `body` sends JSON.
export async function api(path, { method = 'GET', body, form } = {}) {
  let response;
  try {
    const init = form ? { body: form } : { headers: body === undefined ? undefined : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) };
    response = await fetch(path, { method, cache: 'no-store', ...init });
  } catch { throw new ApiError('The ObairGo server is not responding. Check that it is still running.', 0, 'offline'); }
  let data = null;
  try { data = await response.json(); } catch { /* An empty or non-JSON body is reported below. */ }
  if (!response.ok) throw new ApiError(data?.error || `The request failed (${response.status}).`, response.status, data?.code || '');
  return data;
}
