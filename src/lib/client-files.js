export function downloadText(filename, content, type = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function exportWorkspace(state) {
  // Secrets are never part of this frontend state, but build the export from an explicit allowlist.
  const { version, jobs, documents, profile, profileSaved, preferences, servers, resume } = state;
  downloadText('ObairGo-backup.json', JSON.stringify({ version, jobs, documents, profile, profileSaved, preferences, servers, resume }, null, 2), 'application/json');
}
export function mailDraftUrl(recipient, subject, body) {
  if (!/^[^\s@?&#\r\n]+@[^\s@?&#\r\n]+\.[^\s@?&#\r\n]+$/.test(recipient || '')) return '';
  return `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(subject || '')}&body=${encodeURIComponent(body || '')}`;
}

// D72: DOCX and PDF files are made by the local server; the browser saves them under a readable name
// ("Riya Example – Frontend Engineer – Northwind.pdf"), so this keeps spaces and dashes.
export async function downloadExport({ text, format, fileName, title }) {
  let response;
  try { response = await fetch('/api/documents/export', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, format, title }) }); }
  catch { throw new Error('The ObairGo server is not responding. Check that it is still running.'); }
  if (!response.ok) { let message = `The file could not be made (${response.status}).`; try { message = (await response.json()).error || message; } catch { /* Not JSON. */ } throw new Error(message); }
  const url = URL.createObjectURL(await response.blob());
  const a = document.createElement('a');
  a.href = url; a.download = fileName;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
