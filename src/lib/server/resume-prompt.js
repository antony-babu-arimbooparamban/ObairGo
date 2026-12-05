// The resume-reading request (D22, D45, D48, D49). The answer is turned into a profile draft by
// profileFromParsed in src/lib/profile.js, which also removes anything the schema does not allow.

const text = { type: 'string' };
const list = { type: 'array', items: text };
const object = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const written = object({ value: text, fromResume: { type: 'boolean' } });

export const resumeSchema = object({
  name: text, email: text, phone: text, location: text,
  headline: written, summary: written,
  linkedin: text, portfolio: text, github: text,
  skills: list,
  skillGroups: { type: 'array', items: object({ name: text, skills: list }) },
  languages: list,
  experience: { type: 'array', items: object({ title: text, company: text, location: text, start: text, end: text, current: { type: 'boolean' }, bullets: list }) },
  education: { type: 'array', items: object({ degree: text, school: text, location: text, start: text, end: text, grade: text }) },
  projects: { type: 'array', items: object({ name: text, role: text, link: text, start: text, end: text, bullets: list }) },
  certifications: { type: 'array', items: object({ name: text, issuer: text, date: text, link: text }) },
  preferredLocations: list, workMode: text, noticePeriod: text,
});

export const resumeSystem = `You read a resume and return its facts as JSON for a job application profile.

Copy facts exactly as the resume states them. Never invent or guess employers, job titles, dates, degrees, schools, grades, numbers or achievements. When the resume does not state something, use an empty string or an empty list.

- headline: the resume's own title line, if it has one (fromResume: true). If it has none, write a short headline using only facts from the resume (fromResume: false).
- summary: the resume's own summary or objective, if present (fromResume: true). Otherwise write two or three sentences using only facts from the resume (fromResume: false).
- skills: every skill the resume names, one per item, as written.
- skillGroups: sort the skills above into two to six short named groups, such as Frontend, Testing or Tools. Use only skills from the skills list.
- experience: one item per role, most recent first. Write dates as MM/YYYY, or YYYY when the resume gives only the year. Set current to true only when the resume says the role is ongoing, and then set end to "Present". bullets: the duties and achievements as written, one per item.
- education, projects and certifications: as written.
- languages: spoken languages only, not programming languages.
- preferredLocations, workMode and noticePeriod: only when the resume states them.
- Leave out date of birth, age, gender, marital status, photographs, the names of parents or a spouse, religion, caste, nationality, salary or CTC, and identity numbers, even when the resume includes them.

Return only the JSON.`;

// The same rules for Claude reading the resume through the ObairGo extension (D82). Email addresses and phone
// numbers are hidden from Claude; ObairGo fills them in from the file.
export const resumeClaudeRules = resumeSystem.replace('Return only the JSON.', 'Email addresses and phone numbers are hidden from you on purpose: leave them out. ObairGo fills them in from the file itself. When you are done, save the fields with save_resume_reading.');

export const resumePrompt = 'Read the attached resume and return the profile JSON.';
export const resumeTextPrompt = resumeText => `Read this resume and return the profile JSON.\n\n<resume>\n${resumeText}\n</resume>`;

// The JSON from the model's answer. Models without schema support sometimes wrap it in a code fence.
export function readJsonAnswer(answer) {
  const textValue = String(answer || '').trim();
  const start = textValue.indexOf('{'); const end = textValue.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(textValue.slice(start, end + 1)); } catch { return null; }
}

// The summary rewrite (D50) uses the writing model and only the profile's facts.
export const summarySystem = `You write the professional summary at the top of a candidate's resume.

Use only the facts you are given. Do not add employers, titles, numbers, skills or achievements that are not in them. Write two to four sentences in the first person without pronouns (as resumes usually are), plain and specific, in English. Return only the summary text.`;
export const summaryPrompt = facts => `Rewrite the professional summary for this profile.\n\n<profile>\n${facts}\n</profile>`;
