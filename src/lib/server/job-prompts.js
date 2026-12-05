// AI requests for jobs (D63–D70): reading a job page, listing a job's keywords, and writing the application files.
// Answers are checked again in code (sanitizeAnalysis, readJobAnswer, readDocuments), so a schema the model
// ignores cannot add fields.

const text = { type: 'string' };
const list = { type: 'array', items: text };
const object = properties => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const oneOf = values => ({ type: 'string', enum: values });

// ---- Reading a job page that has no standard job details (D63) ----

export const jobPageSchema = object({
  isJobPost: { type: 'boolean' },
  role: text, company: text, location: text,
  workMode: oneOf(['Remote', 'Hybrid', 'On-site', '']),
  salary: text, recruiterEmail: text, description: text,
});

export const jobPageSystem = `You read the text of one web page and return the job post on it as JSON.

Copy facts exactly as the page states them. Never invent or guess a title, company, location, salary or email.
- isJobPost: false when the page is not one job post (a list of jobs, a sign-in page, an error page, a company home page).
- role, company, location, salary: as written on the page; empty when not stated.
- workMode: Remote, Hybrid or On-site when the page says so; otherwise empty.
- recruiterEmail: an email address the page gives for applying or for the recruiter; otherwise empty.
- description: the job's description, responsibilities, requirements and benefits, copied word for word with their line breaks. Start list items with "• ". Leave out menus, cookie notices, other jobs, sign-up forms and page footers.

Return only the JSON.`;

export const jobPagePrompt = ({ url, title, text: page }) => `Read this job page and return the job JSON.\n\n<page url="${url.replace(/"/g, '%22')}" title="${title.replace(/"/g, "'")}">\n${page}\n</page>`;

// ---- The job's keywords (D65, D66) ----

export const analysisSchema = object({
  keywords: { type: 'array', items: object({ term: text, aliases: list, importance: oneOf(['high', 'medium', 'low']) }) },
  experience: object({ minYears: text, maxYears: text, text }),
  degree: object({ level: oneOf(['', 'diploma', 'bachelor', 'master', 'doctorate']), field: text, text }),
  recruiterEmail: text,
});

// The rules are shared with Claude through the MCP connector (D78), so both paths list keywords the same way.
export const analysisRules = `- keywords: at most 25 hard skills, tools, technologies, methods, domain knowledge and certifications the post asks for, most important first. Leave out soft skills (communication, teamwork, ownership, problem solving), years of experience, degrees, benefits and company values.
  - term: the short name as the post writes it, such as "React", "CI/CD" or "AWS".
  - aliases: other common spellings or names of the same thing, such as "React.js" and "ReactJS" for React. Never a different skill. Empty when there are none.
  - importance: "high" when the post requires it or repeats it, "medium" when it is listed as wanted, "low" when it is a nice-to-have or mentioned once in passing.
- experience: minYears and maxYears as numbers written as text (for example "3"), empty when the post does not say. text: the post's own words about experience, or empty.
- degree: level is the lowest degree the post requires (diploma, bachelor, master or doctorate), or empty when it requires none. field: the subject, if stated. text: the post's own words, or empty.
- recruiterEmail: an email address the post gives for applying or for the recruiter, copied exactly; otherwise empty.`;

export const analysisSystem = `You read a job post and list what an applicant tracking system would look for in a resume. Return JSON.

${analysisRules}

Return only the JSON.`;

export const analysisPrompt = job => `List the keywords for this job.\n\n<job>\nTitle: ${job.role}\nCompany: ${job.company}\n\n${job.description}\n</job>`;

// ---- Application files (D68–D70) ----

export const documentKinds = ['resume', 'letter', 'email'];
const documentSchemas = {
  resume: { resume: text },
  letter: { coverLetter: text },
  email: { email: object({ subject: text, body: text }) },
};
export const documentsSchema = which => object(Object.assign({}, ...which.map(kind => documentSchemas[kind])));

export const tones = ['Clear and professional', 'Professional and warm', 'Concise'];
export const lengths = ['One page', 'Two pages', 'Short'];

// Shared with Claude through the MCP connector (D78).
export const documentsRules = `Honesty comes first:
- Use only the facts in <profile>. Reword and reorder them so the most relevant come first for this job.
- Never add an employer, job title, date, degree, school, certification, number, metric or achievement that is not in the profile. Never change a date or a title.
- Use a keyword from <keywords> only when the profile shows it or it is listed under "The candidate confirmed". Leave the others out.
- Never mention salary, CTC, age, gender, marital status, religion or a photograph.
- Write in English. Do not use tables, columns, emoji or icons.

The resume (when asked for) is plain text in this exact format, without the name or contact details, which ObairGo adds:
SUMMARY
Two to four sentences for this job.

SKILLS
Group name: skill, skill, skill

EXPERIENCE
Job title, Company | Start – End | Location
• One achievement or duty per bullet, starting with a verb.

PROJECTS
Project name | Start – End
• Bullet

EDUCATION
Degree, School | Start – End

CERTIFICATIONS
Certification, Issuer | Date

Rules for the resume: headings in capitals exactly as above; leave out a section the profile has nothing for; most recent role first; three to six bullets for recent roles and fewer for older ones; dates as the profile writes them, with "Present" for a current role. Fit the length you are given.

The cover letter (when asked for) is 250 to 350 words in three or four paragraphs: why this role and company, two or three real achievements from the profile that match the job, and a short close. Start with "Dear Hiring Team at <company>," (or "Dear <name>," when the job names the recruiter). End with "Sincerely," on its own line. Do not write a name or signature; ObairGo adds them.

The email (when asked for) has a subject and a body of 80 to 150 words: who the candidate is, why they fit, and that the resume and cover letter are attached. End with "Best regards," on its own line, without a name.`;

export const documentsSystem = `You write job application files for one candidate and one job. Return JSON.

${documentsRules}`;

export function documentsPrompt({ job, facts, keywords, confirmed, which, tone, length }) {
  const asked = which.map(kind => ({ resume: `the resume (length: ${length})`, letter: 'the cover letter', email: 'the email' })[kind]).join(', ');
  const keywordLines = keywords.length ? keywords.map(k => `- ${k.term} (${k.importance})`).join('\n') : '- None listed';
  return `Write ${asked} for this job. Tone: ${tone}.\n\n<job>\nTitle: ${job.role}\nCompany: ${job.company}\n\n${job.description}\n</job>\n\n<keywords>\n${keywordLines}\nThe candidate confirmed: ${confirmed.length ? confirmed.join(', ') : 'none'}\n</keywords>\n\n<profile>\n${facts}\n</profile>`;
}
