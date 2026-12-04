import { getDb } from '@/lib/server/db';
import { HttpError, json, route } from '@/lib/server/http';
import { MAX_RESUME_BYTES, publicResume, resumeView, saveResumeFile } from '@/lib/server/resume';

// The resume, a draft waiting for review, and what reading and rewriting cost with the chosen models.
export const GET = route(async () => json(await resumeView(await getDb())));

// Stores the uploaded PDF or DOCX (D42, D51). Reading starts with POST /api/resume/parse.
export const POST = route(async request => {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > MAX_RESUME_BYTES + 64_000) throw new HttpError(413, 'Choose a resume up to 10 MB.', 'too-large');
  let form;
  try { form = await request.formData(); } catch { throw new HttpError(400, 'Send the resume as a file upload.'); }
  const file = form.get('file');
  if (!file || typeof file.arrayBuffer !== 'function') throw new HttpError(400, 'Choose a resume file.');
  if (file.size > MAX_RESUME_BYTES) throw new HttpError(413, 'Choose a resume up to 10 MB.', 'too-large');
  const db = await getDb();
  const { resume, reused } = await saveResumeFile(db, { name: file.name, bytes: Buffer.from(await file.arrayBuffer()) });
  return json({ resume: publicResume(resume), reused });
}, { write: true, accept: ['multipart/form-data'] });
