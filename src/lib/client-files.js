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
  const { version, jobs, documents, profile, profileSaved, preferences, servers, database, resume } = state;
  downloadText('ObairGo-backup.json', JSON.stringify({ version, jobs, documents, profile, profileSaved, preferences, servers, database, resume }, null, 2), 'application/json');
}
export function mailDraftUrl(recipient, subject, body) {
  if (!/^[^\s@?&#\r\n]+@[^\s@?&#\r\n]+\.[^\s@?&#\r\n]+$/.test(recipient || '')) return '';
  return `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(subject || '')}&body=${encodeURIComponent(body || '')}`;
}
