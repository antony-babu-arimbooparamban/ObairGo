import path from 'node:path';
import { AlignmentType, BorderStyle, Document, LevelFormat, Packer, Paragraph, TabStopType, TextRun, convertMillimetersToTwip } from 'docx';
import PDFDocument from 'pdfkit';
import { parseResumeText } from '../resume-format.js';
import { HttpError } from './http.js';

// DOCX and PDF files made on this computer (D72): A4, one column, no tables, columns, icons or photo, so applicant
// tracking systems read them in order. Arial in DOCX; Arimo (the same widths, open licence) embedded in the PDF.
// Name 20 pt, headings 10.5 pt bold capitals over a thin rule, body 10 pt, margins 18 mm.

export const exportFormats = ['docx', 'pdf'];
export const exportTypes = ['ATS resume', 'Cover letter'];
const MARGIN_MM = 18;
const GREY = '4A4F57';
const RULE = 'B8BEC7';

// ---- DOCX ----

const A4_TWIPS = { width: 11906, height: 16838 };
const half = points => Math.round(points * 2);

export async function toDocx(text, { title = '' } = {}) {
  const margin = convertMillimetersToTwip(MARGIN_MM);
  const width = A4_TWIPS.width - 2 * margin;
  const { header, blocks } = parseResumeText(text);
  const run = (value, extra = {}) => new TextRun({ text: value, font: 'Arial', size: half(10), ...extra });
  const children = [];
  if (header.name) children.push(new Paragraph({ children: [run(header.name, { bold: true, size: half(20) })], spacing: { after: 40 } }));
  if (header.title) children.push(new Paragraph({ children: [run(header.title, { size: half(11) })], spacing: { after: 40 } }));
  if (header.contact) children.push(new Paragraph({ children: [run(header.contact, { size: half(9.5), color: GREY })], spacing: { after: 160 } }));
  for (const block of blocks) {
    if (block.type === 'heading') children.push(new Paragraph({ keepNext: true, children: [run(block.text.toUpperCase(), { bold: true, size: half(10.5) })], spacing: { before: 200, after: 90 }, border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: RULE, space: 2 } } }));
    else if (block.type === 'entry') children.push(new Paragraph({ keepNext: true, tabStops: [{ type: TabStopType.RIGHT, position: width }], children: [run(block.title, { bold: true }), ...(block.right ? [run(`\t${block.right}`, { size: half(9.5), color: GREY })] : [])], spacing: { before: block.spaced ? 140 : 90, after: 40 } }));
    else if (block.type === 'bullet') children.push(new Paragraph({ numbering: { reference: 'bullets', level: 0 }, children: [run(block.text)], spacing: { after: 30 } }));
    else children.push(new Paragraph({ children: [run(block.text)], spacing: { before: block.spaced ? 140 : 0, after: 60 } }));
  }
  const doc = new Document({
    creator: 'ObairGo', title,
    styles: { default: { document: { run: { font: 'Arial', size: half(10) } } } },
    numbering: { config: [{ reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 340, hanging: 220 } } } }] }] },
    sections: [{ properties: { page: { size: A4_TWIPS, margin: { top: margin, right: margin, bottom: margin, left: margin } } }, children }],
  });
  return Packer.toBuffer(doc);
}

// ---- PDF ----

const fontsDir = () => path.join(process.cwd(), 'node_modules', '@fontsource', 'arimo', 'files');
// The font files come in parts by alphabet: Latin first, then extended Latin (ā, ł, ő, ₹ and more).
const fontParts = { regular: ['latin-400', 'latin-ext-400'], bold: ['latin-700', 'latin-ext-700'] };
const pt = mm => (mm / 25.4) * 72;

export function toPdf(text, { title = '' } = {}) {
  const margin = pt(MARGIN_MM);
  const doc = new PDFDocument({ size: 'A4', margins: { top: margin, bottom: margin, left: margin, right: margin }, font: path.join(fontsDir(), 'arimo-latin-400-normal.woff'), info: { Title: title, Creator: 'ObairGo', Producer: 'ObairGo' }, pdfVersion: '1.7' });
  const glyphs = {};
  for (const parts of Object.values(fontParts)) for (const part of parts) {
    doc.registerFont(part, path.join(fontsDir(), `arimo-${part}-normal.woff`));
    doc.font(part); glyphs[part] = doc._font?.font;
  }
  const has = (part, code) => glyphs[part]?.hasGlyphForCodePoint ? glyphs[part].hasGlyphForCodePoint(code) : true;
  // Splits text into pieces by the font part that has each character.
  const runs = (value, weight) => {
    const [main, ext] = fontParts[weight];
    const out = [];
    for (const char of value) {
      const code = char.codePointAt(0);
      const part = has(main, code) || !has(ext, code) ? main : ext;
      if (out.length && out.at(-1).part === part) out.at(-1).text += char; else out.push({ part, text: char });
    }
    return out.length ? out : [{ part: main, text: '' }];
  };
  const width = doc.page.width - 2 * margin;
  const left = margin;
  const bottom = () => doc.page.height - margin;
  const write = (value, { weight = 'regular', size = 10, color = '#000000', x = left, y, w = width, ...options }) => {
    const pieces = runs(value, weight);
    pieces.forEach((piece, i) => {
      doc.font(piece.part).fontSize(size).fillColor(color);
      const opts = { width: w, lineGap: 2.2, ...options, continued: i < pieces.length - 1 };
      if (i === 0) doc.text(piece.text, x, y ?? doc.y, opts); else doc.text(piece.text, opts);
    });
  };
  const measure = (value, weight, size) => runs(value, weight).reduce((sum, piece) => sum + doc.font(piece.part).fontSize(size).widthOfString(piece.text), 0);
  const room = needed => { if (doc.y + needed > bottom()) doc.addPage(); };

  const { header, blocks } = parseResumeText(text);
  doc.y = margin;
  if (header.name) write(header.name, { weight: 'bold', size: 20 });
  if (header.title) { doc.y += 2; write(header.title, { size: 11 }); }
  if (header.contact) { doc.y += 2; write(header.contact, { size: 9.5, color: `#${GREY}` }); }
  doc.y += 8;
  for (const block of blocks) {
    if (block.type === 'heading') {
      room(48); doc.y += 9;
      write(block.text.toUpperCase(), { weight: 'bold', size: 10.5 });
      const lineY = doc.y + 1;
      doc.moveTo(left, lineY).lineTo(left + width, lineY).lineWidth(0.6).strokeColor(`#${RULE}`).stroke();
      doc.y = lineY + 5;
    } else if (block.type === 'entry') {
      room(30); doc.y += block.spaced ? 7 : 4;
      const y = doc.y;
      const rightWidth = block.right ? Math.min(measure(block.right, 'regular', 9.5), width * 0.45) : 0;
      if (block.right) write(block.right, { size: 9.5, color: `#${GREY}`, x: left + width - rightWidth, y: y + 0.5, w: rightWidth + 1, align: 'right', lineBreak: false });
      write(block.title, { weight: 'bold', x: left, y, w: width - rightWidth - (rightWidth ? 12 : 0) });
      doc.y = Math.max(doc.y, y + 12.5) + 1.5;
    } else if (block.type === 'bullet') {
      room(14);
      const y = doc.y;
      write('•', { x: left + 3, y, w: 10, lineBreak: false });
      write(block.text, { x: left + 14, y, w: width - 14 });
      doc.y += 1.5;
    } else {
      room(14); doc.y += block.spaced ? 7 : 0;
      write(block.text, { x: left, w: width });
      doc.y += 3;
    }
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}

export async function exportDocument({ text, format, title }) {
  if (!exportFormats.includes(format)) throw new HttpError(400, 'Choose DOCX or PDF.', 'bad-format');
  const body = typeof text === 'string' ? text.slice(0, 60000) : '';
  if (!body.trim()) throw new HttpError(400, 'This document is empty. Add its text first.', 'empty');
  const name = typeof title === 'string' ? title.slice(0, 200) : '';
  return format === 'docx' ? toDocx(body, { title: name }) : toPdf(body, { title: name });
}
