export const DRAFTS_KEY = 'obairgo.job-drafts.v1';
export const MAX_DRAFTS = 100;

export function normalizeJobUrl(value) {
  if (!value?.trim()) return '';
  const url = new URL(value.trim());
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Enter a valid http or https job URL without credentials.');
  }
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) {
    if (key.startsWith('utm_') || ['fbclid', 'gclid'].includes(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  url.pathname = url.pathname.replace(/\/+$/, '') || '/';
  return url.toString();
}

export function validateDraft(input, existing = []) {
  const role = String(input.role || '').trim();
  const company = String(input.company || '').trim();
  const description = String(input.description || '').trim();
  if (!role || !company || !description) return { error: 'Add the job title, company and job description.' };
  if (role.length > 160 || company.length > 160 || description.length > 30000) return { error: 'Keep the title and company under 160 characters and the description under 30,000.' };
  let url;
  try { url = normalizeJobUrl(input.url); } catch { return { error: 'Enter a valid http or https job URL.' }; }
  if (url && existing.some(job => {
    try { return normalizeJobUrl(job.url) === url; } catch { return false; }
  })) return { error: 'This job is already saved. Check Recent jobs before adding another copy.' };
  const email = String(input.email || '').trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Enter a valid recruiter email, or leave it empty.' };
  return { data: { role, company, description, url, email, location: String(input.location || '').trim(), workMode: input.workMode || 'Remote', salary: String(input.salary || '').trim() } };
}

export function readDrafts(raw) {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set();
    return parsed.filter(item => item && typeof item.id === 'string' && typeof item.role === 'string' && typeof item.company === 'string' && typeof item.description === 'string').slice(0, MAX_DRAFTS).flatMap(item => {
      if (seen.has(item.id)) return [];
      seen.add(item.id);
      let url = '';
      try { url = normalizeJobUrl(typeof item.url === 'string' ? item.url : ''); } catch { /* Untrusted stored URLs never become executable links. */ }
      return [{ id: item.id, role: item.role.slice(0, 160), company: item.company.slice(0, 160), description: item.description.slice(0, 30000), location: typeof item.location === 'string' ? item.location.slice(0, 160) : '', workMode: typeof item.workMode === 'string' ? item.workMode : 'Remote', salary: typeof item.salary === 'string' ? item.salary.slice(0, 160) : '', email: typeof item.email === 'string' ? item.email : '', url, localDraft: true, stage: 'Saved', match: null, files: 0, updated: 'Saved locally' }];
    });
  } catch { return []; }
}
