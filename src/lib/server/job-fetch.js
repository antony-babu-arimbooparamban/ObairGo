import { lookup as dnsLookup } from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import { BlockList, isIP } from 'node:net';
import zlib from 'node:zlib';
import { HttpError } from './http.js';

// Reads a job post from its link on this computer (D63). Only public web addresses are opened: a link to this
// computer, the local network or a cloud metadata address is refused, also when a public name points there or a
// redirect leads there. At most 3 redirects, 15 seconds and 3 MB.

export const MAX_PAGE_BYTES = 3 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 15_000;
const USER_AGENT = 'Mozilla/5.0 (compatible; ObairGo job reader)';

const blocked = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]) blocked.addSubnet(net, prefix, 'ipv4');
for (const [net, prefix] of [['::', 128], ['::1', 128], ['64:ff9b::', 96], ['100::', 64], ['2001:db8::', 32], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]]) blocked.addSubnet(net, prefix, 'ipv6');

// True only for addresses on the public internet. IPv4 written inside IPv6 (::ffff:10.0.0.1) is checked as IPv4.
export function isPublicAddress(address) {
  const value = String(address || '').replace(/^\[|\]$/g, '').replace(/%.*$/, '');
  const mapped = value.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped) return isPublicAddress(mapped[1]);
  const family = isIP(value);
  if (!family) return false;
  return !blocked.check(value, family === 4 ? 'ipv4' : 'ipv6');
}

// The link as it will be opened, or an error the person can act on.
export function checkJobUrl(value) {
  let url;
  try { url = new URL(String(value || '').trim()); } catch { throw new HttpError(400, 'Enter the full job link, starting with https://', 'bad-url'); }
  if (!['http:', 'https:'].includes(url.protocol)) throw new HttpError(400, 'Only http and https job links can be read.', 'bad-url');
  if (url.username || url.password) throw new HttpError(400, 'Remove the user name or password from the link.', 'bad-url');
  if (url.port && !['80', '443'].includes(url.port)) throw new HttpError(400, 'ObairGo opens job links on the usual web ports only.', 'bad-url');
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal') || (!host.includes('.') && !isIP(host))) throw new HttpError(400, 'This link points to this computer or your local network. ObairGo only opens public job pages.', 'private-url');
  if (isIP(host) && !isPublicAddress(host)) throw new HttpError(400, 'This link points to this computer or your local network. ObairGo only opens public job pages.', 'private-url');
  url.hash = '';
  return url;
}

// Name lookup for the connection itself, so the address checked is the address used.
export function publicLookup(hostname, options, callback) {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err);
    if (!addresses.length || addresses.some(a => !isPublicAddress(a.address))) return callback(Object.assign(new Error('This job link leads to a private network address.'), { code: 'EPRIVATE' }));
    if (options?.all) return callback(null, addresses);
    return callback(null, addresses[0].address, addresses[0].family);
  });
}

function requestOnce(url, signal) {
  return new Promise((resolve, reject) => {
    const client = url.protocol === 'https:' ? https : http;
    const req = client.request(url, {
      method: 'GET', lookup: publicLookup, signal, agent: false,
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml;q=0.9,text/plain;q=0.5', 'Accept-Language': 'en', 'Accept-Encoding': 'gzip, deflate, br' },
    }, res => {
      const status = res.statusCode || 0;
      if (status >= 300 && status < 400 && res.headers.location) { res.resume(); resolve({ status, location: res.headers.location }); return; }
      const encoding = String(res.headers['content-encoding'] || '').toLowerCase();
      const stream = encoding === 'gzip' ? res.pipe(zlib.createGunzip()) : encoding === 'deflate' ? res.pipe(zlib.createInflate()) : encoding === 'br' ? res.pipe(zlib.createBrotliDecompress()) : res;
      const chunks = []; let size = 0;
      stream.on('data', chunk => {
        size += chunk.length;
        if (size > MAX_PAGE_BYTES) { req.destroy(); reject(new HttpError(413, 'This page is larger than 3 MB. Paste the job description instead.', 'too-large')); return; }
        chunks.push(chunk);
      });
      stream.on('end', () => resolve({ status, type: String(res.headers['content-type'] || ''), body: Buffer.concat(chunks) }));
      stream.on('error', reject);
    });
    req.on('error', reject);
    req.end();
  });
}

// GET with redirects checked one by one. Returns { status, type, text, finalUrl }.
export async function fetchPublicPage(value, { timeoutMs = TIMEOUT_MS } = {}) {
  let url = checkJobUrl(value);
  const signal = AbortSignal.timeout(timeoutMs);
  try {
    for (let hop = 0; ; hop += 1) {
      const answer = await requestOnce(url, signal);
      if (answer.location) {
        if (hop >= MAX_REDIRECTS) throw new HttpError(502, 'The job link redirected too many times. Paste the job description instead.', 'needs-paste');
        url = checkJobUrl(new URL(answer.location, url).toString());
        continue;
      }
      const charset = answer.type.match(/charset=["']?([\w-]+)/i)?.[1] || 'utf-8';
      let text;
      try { text = new TextDecoder(charset).decode(answer.body); } catch { text = new TextDecoder('utf-8').decode(answer.body); }
      return { status: answer.status, type: answer.type.toLowerCase(), text, finalUrl: url.toString() };
    }
  } catch (err) {
    if (err instanceof HttpError) throw err;
    if (err?.code === 'EPRIVATE') throw new HttpError(400, 'This job link leads to this computer or a private network. ObairGo only opens public job pages.', 'private-url');
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') throw new HttpError(504, 'The job site did not answer within 15 seconds. Try again, or paste the job description.', 'needs-paste');
    if (['ENOTFOUND', 'EAI_AGAIN'].includes(err?.code)) throw new HttpError(502, 'The job site could not be found. Check the link, or paste the job description.', 'needs-paste');
    throw new HttpError(502, 'The job site could not be reached from this computer. Paste the job description instead.', 'needs-paste');
  }
}

// ---- Reading the page ----

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', bull: '•', hellip: '…', middot: '·', copy: '©', reg: '®', trade: '™', euro: '€', pound: '£', rupee: '₹' };
export function decodeEntities(value) {
  return String(value || '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, code) => {
    if (code[0] === '#') { const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; }
    return entities[code.toLowerCase()] ?? all;
  });
}

// HTML to readable text: paragraphs and list items keep their own lines.
export function htmlToText(html, { dropLayout = false } = {}) {
  let value = String(html || '').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|svg|template|iframe|head)\b[\s\S]*?<\/\1>/gi, ' ');
  if (dropLayout) value = value.replace(/<(nav|footer|header|aside|form)\b[\s\S]*?<\/\1>/gi, ' ');
  value = value.replace(/<li\b[^>]*>/gi, '\n• ').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|section|article|ul|ol|h[1-6]|tr|table|blockquote)>/gi, '\n').replace(/<(p|div|h[1-6]|ul|ol|table|section)\b[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ');
  value = decodeEntities(value);
  return value.split('\n').map(line => line.replace(/[ \t\f\v ]+/g, ' ').trim()).filter((line, i, all) => line || (all[i - 1] && all[i - 1].trim())).join('\n').replace(/\n{3,}/g, '\n\n').replace(/^•\s*$/gm, '').trim();
}

// schema.org JobPosting blocks on the page (JSON-LD), in any of the usual shapes.
export function findJobPosting(html) {
  const found = [];
  const visit = node => {
    if (!node || typeof node !== 'object' || found.length) return;
    if (Array.isArray(node)) { node.forEach(visit); return; }
    const type = node['@type'];
    if ((Array.isArray(type) ? type : [type]).some(t => typeof t === 'string' && t.toLowerCase() === 'jobposting')) { found.push(node); return; }
    if (node['@graph']) visit(node['@graph']);
    if (node.mainEntity) visit(node.mainEntity);
  };
  for (const [, body] of String(html || '').matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    const raw = body.trim().replace(/^<!\[CDATA\[|\]\]>$/g, '').replace(/^<!--|-->$/g, '');
    try { visit(JSON.parse(raw)); } catch { /* A broken block is skipped. */ }
    if (found.length) break;
  }
  return found[0] || null;
}

const pick = (...values) => values.find(v => typeof v === 'string' && v.trim())?.trim() || '';
const symbols = { INR: '₹', USD: '$', EUR: '€', GBP: '£', AUD: 'A$', CAD: 'C$', SGD: 'S$', AED: 'AED ' };
const units = { YEAR: 'a year', MONTH: 'a month', WEEK: 'a week', DAY: 'a day', HOUR: 'an hour' };
function formatSalary(base) {
  if (!base || typeof base !== 'object') return typeof base === 'string' || typeof base === 'number' ? String(base) : '';
  const value = base.value && typeof base.value === 'object' ? base.value : { value: base.value };
  const currency = String(base.currency || value.currency || '').toUpperCase();
  const symbol = symbols[currency] ?? (currency ? `${currency} ` : '');
  const format = n => { const x = Number(n); return Number.isFinite(x) && x > 0 ? x.toLocaleString(currency === 'INR' ? 'en-IN' : 'en-US') : ''; };
  const min = format(value.minValue); const max = format(value.maxValue); const one = format(value.value);
  const amount = min && max && min !== max ? `${symbol}${min}–${max}` : (min || max || one) ? `${symbol}${min || max || one}` : '';
  const unit = units[String(value.unitText || base.unitText || '').toUpperCase()] || '';
  return amount ? [amount, unit].filter(Boolean).join(' ') : '';
}
function formatPlace(location) {
  const places = (Array.isArray(location) ? location : [location]).map(place => {
    const address = place?.address && typeof place.address === 'object' ? place.address : place;
    if (typeof address === 'string') return address;
    const country = typeof address?.addressCountry === 'object' ? address.addressCountry?.name : address?.addressCountry;
    return [address?.addressLocality, address?.addressRegion, country].filter(v => typeof v === 'string' && v.trim()).map(v => v.trim()).filter((v, i, all) => all.indexOf(v) === i).join(', ');
  }).filter(Boolean);
  return [...new Set(places)].slice(0, 3).join(' · ');
}
export function guessWorkMode(...texts) {
  const all = texts.join(' ').toLowerCase();
  if (/\bhybrid\b/.test(all)) return 'Hybrid';
  if (/\b(remote|work from home|wfh|telecommute)\b/.test(all)) return 'Remote';
  return 'On-site';
}
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// A recruiter address written in the post (D73), shown for the person to confirm. Addresses meant for no reply are skipped.
export function findEmail(text) {
  return (String(text || '').match(EMAIL) || []).find(e => !/^(no-?reply|donotreply|privacy|support|info|help|abuse|webmaster)@/i.test(e) && !/\.(png|jpe?g|gif|svg|webp)$/i.test(e)) || '';
}

// The job form's fields from a JobPosting block.
export function jobFromPosting(posting, pageUrl) {
  const org = posting.hiringOrganization;
  const description = htmlToText(decodeEntities(String(posting.description || '')).includes('<') ? decodeEntities(String(posting.description || '')) : String(posting.description || ''));
  const remote = String(posting.jobLocationType || '').toUpperCase().includes('TELECOMMUTE');
  const location = formatPlace(posting.jobLocation) || (remote ? formatPlace(posting.applicantLocationRequirements) : '');
  return {
    role: pick(posting.title, posting.name).slice(0, 160),
    company: pick(typeof org === 'string' ? org : org?.name).slice(0, 160),
    location: location.slice(0, 160),
    workMode: remote ? 'Remote' : guessWorkMode(location, description.slice(0, 2000)),
    salary: formatSalary(posting.baseSalary || posting.estimatedSalary).slice(0, 160),
    email: findEmail(description),
    description: description.slice(0, 30000),
    url: pageUrl,
  };
}

// Pages that ask the visitor to sign in instead of showing the job.
export function looksLikeLoginWall(finalUrl, text) {
  if (/\/(login|signin|sign-in|authwall|checkpoint|uas\/login|auth)(\/|\?|$)/i.test(new URL(finalUrl).pathname)) return true;
  const short = text.length < 1500;
  return short && /\b(sign in|log in|login|join now|create an account)\b/i.test(text) && !/\b(responsibilit|requirement|qualification|experience)\w*/i.test(text);
}

export function pageTitle(html) {
  const og = String(html).match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1];
  return decodeEntities(og || String(html).match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').replace(/\s+/g, ' ').trim();
}

// What a status code means for the person: blocked sites need the description pasted (D63).
export function blockedStatus(status) {
  return status === 999 || status === 401 || status === 403 || status === 429 || status === 451;
}
