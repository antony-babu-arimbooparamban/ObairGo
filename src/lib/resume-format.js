// The plain-text format of resumes and cover letters (D71), read the same way by the editor preview,
// the DOCX file and the PDF file (D72):
// - the first lines, up to the first blank line or heading (at most three), are the name, title and contact line
//   (with two lines, the second is the title unless it looks like contact details);
// - a line in CAPITALS is a section heading;
// - a line starting with "•" (or "-" or "*") is a bullet;
// - a line with " | " in it is an entry: "Frontend Engineer, Example Studio | Jan 2023 – Present | Kochi"
//   shows the first part in bold and the rest on the right;
// - any other line is a paragraph; a blank line before it adds space (between letter paragraphs).

const HEADING = /^(?=.*[A-Z])[A-Z0-9][A-Z0-9 &/,'’().+-]{1,48}$/;
const BULLET = /^\s*[•\-*·]\s+/;
export const isHeading = line => HEADING.test(line.trim()) && !/[a-z]/.test(line);

export function parseResumeText(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n').map(line => line.replace(/\s+$/, ''));
  let i = 0;
  while (i < lines.length && !lines[i].trim()) i += 1;
  const head = [];
  // The first line is the name even when it is written in capitals.
  while (i < lines.length && head.length < 3 && lines[i].trim() && (!head.length || !isHeading(lines[i]))) { head.push(lines[i].trim()); i += 1; }
  const header = { name: head[0] || '', title: head.length === 3 ? head[1] : head.length === 2 && !looksLikeContact(head[1]) ? head[1] : '', contact: head.length === 3 ? head[2] : head.length === 2 && looksLikeContact(head[1]) ? head[1] : '' };
  const blocks = [];
  let gap = false;
  for (; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) { gap = blocks.length > 0; continue; }
    const spaced = gap; gap = false;
    if (isHeading(line)) blocks.push({ type: 'heading', text: line });
    else if (BULLET.test(line)) blocks.push({ type: 'bullet', text: line.replace(BULLET, ''), spaced });
    else if (line.includes(' | ')) { const [title, ...rest] = line.split(' | ').map(part => part.trim()).filter(Boolean); blocks.push({ type: 'entry', title: title || '', right: rest.join(' · '), spaced }); }
    // Each line is its own paragraph; `spaced` marks a blank line before it (between letter paragraphs).
    else blocks.push({ type: 'paragraph', text: line, spaced });
  }
  return { header, blocks };
}

function looksLikeContact(line) { return /@|\+?\d[\d\s-]{6,}|linkedin|github|https?:|\.com|\.in\b|\|/.test(line); }

// "Riya Example – Frontend Engineer – Northwind.pdf" (D72). Characters file systems refuse are removed.
export function exportFileName({ name, middle, company, format }) {
  const clean = value => String(value || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  const parts = [clean(name) || 'Resume', clean(middle), clean(company)].filter(Boolean);
  return `${parts.join(' – ')}.${format}`;
}

// The file name and title of an exported resume or cover letter.
export function exportNames({ type, text, profileName, role, company, format }) {
  const name = parseResumeText(text).header.name || profileName;
  const fileName = exportFileName({ name, middle: type === 'Cover letter' ? 'Cover letter' : role, company, format });
  return { fileName, title: fileName.replace(/\.(docx|pdf)$/, '') };
}
