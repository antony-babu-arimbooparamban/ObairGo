import { exportDocument } from '@/lib/server/document-export';
import { readJson, route } from '@/lib/server/http';

// D72: a DOCX or PDF file made on this computer from the document's text.
const types = { docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', pdf: 'application/pdf' };
export const POST = route(async request => {
  const body = await readJson(request, 300_000);
  const file = await exportDocument(body || {});
  return new Response(file, { headers: { 'Content-Type': types[body.format], 'Content-Disposition': 'attachment', 'Cache-Control': 'no-store' } });
}, { write: true });
