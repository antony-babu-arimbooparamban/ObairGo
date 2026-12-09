// ObairGo in Claude (D74–D80): the tools Claude Desktop sees, and the short messages "Do this in Claude" copies.
// Plain data, safe for the browser and the server.

export const CONNECTOR_NAME = 'obairgo';
export const EXTENSION_FILE = 'obairgo.mcpb';

// Name, title and description of every tool. The MCP server and the extension's manifest both use this list.
export const claudeTools = [
  { name: 'list_jobs', title: 'List saved jobs', description: 'Lists the jobs saved in ObairGo with their id, stage, match % and files.' },
  { name: 'get_job', title: 'Read a job', description: 'Reads one saved job: the description, the keyword match with what is missing, the experience and degree checks, and its files.' },
  { name: 'read_resume', title: 'Read the uploaded resume', description: 'Returns the text of the resume uploaded in ObairGo, with email addresses and phone numbers hidden, and ObairGo’s reading rules. Call it before save_resume_reading.' },
  { name: 'save_resume_reading', title: 'Fill the profile from the resume', description: 'Saves the facts read from the resume as a profile draft. The person reviews it in ObairGo before it becomes the profile; ObairGo fills in the email and phone itself.' },
  { name: 'get_profile', title: 'Read the profile', description: 'Reads the facts in the ObairGo profile that applications may use. Contact details and salary are left out.' },
  { name: 'read_job_link', title: 'Read a job link', description: 'Opens a public job page from this computer and returns its job details, or the page text to read.' },
  { name: 'add_job', title: 'Add a job', description: 'Saves a job in ObairGo.' },
  { name: 'get_analysis_brief', title: 'Get the analysis rules', description: 'Returns ObairGo’s rules for listing a job’s keywords, with the job post. Call it before save_job_analysis.' },
  { name: 'save_job_analysis', title: 'Save a job analysis', description: 'Saves the job’s keywords, experience and degree. ObairGo works out the match % from the profile.' },
  { name: 'confirm_keywords', title: 'Confirm keywords', description: 'Marks missing keywords the person really has, for this job only. They count in the match and may be used in this job’s files.' },
  { name: 'get_writing_brief', title: 'Get the writing rules', description: 'Returns ObairGo’s honesty rules, format and facts for the resume, cover letter and email. Call it before save_documents.' },
  { name: 'save_documents', title: 'Save application files', description: 'Saves the resume, cover letter and email for a job as new versions. ObairGo adds the name, contact lines and signature.' },
  { name: 'set_job_stage', title: 'Change a job’s stage', description: 'Moves a job to Saved, Applied, Interview, Offer or Rejected.' },
  { name: 'export_document', title: 'Save a PDF or DOCX', description: 'Saves a resume or cover letter as PDF or DOCX in the Downloads folder.' },
  { name: 'list_tags', title: 'List tags', description: 'Lists the tag groups (Country, Location and the person’s own) with their tags and how many jobs use each.' },
  { name: 'set_job_tags', title: 'Tag a job', description: 'Adds or removes tags on a saved job. A new tag name is added to its group; Country takes a country name.' },
];

// What the Connectors card says Claude did last.
export const toolActions = {
  list_jobs: 'looked at your jobs', get_job: 'read a job', get_profile: 'read your profile', read_job_link: 'read a job link',
  read_resume: 'read your resume', save_resume_reading: 'filled your profile from your resume',
  add_job: 'added a job', get_analysis_brief: 'started a job analysis', save_job_analysis: 'saved a job analysis',
  confirm_keywords: 'confirmed keywords', get_writing_brief: 'started writing application files', save_documents: 'saved application files',
  set_job_stage: 'changed a job’s stage', export_document: 'saved a file to Downloads',
};

export const claudePrompts = [
  { name: 'analyze_job', title: 'Analyze a job', description: 'Finds the job’s keywords with ObairGo’s rules and saves the match.', argument: 'The job: its ObairGo id, its title and company, or a link.' },
  { name: 'write_application', title: 'Write my application', description: 'Writes the ATS resume, cover letter and email from the profile’s real facts and saves them.', argument: 'The job: its ObairGo id, or its title and company.' },
];

// The message each prompt starts. The extension's manifest passes `${arguments.job}` as the job.
export function promptText(name, job) {
  return name === 'analyze_job'
    ? `Use ObairGo to analyze this job: ${job}\nIf it is a link that is not saved yet, read it with read_job_link and save it with add_job first. Then call get_analysis_brief, follow its rules exactly, and save with save_job_analysis. Tell me the match % and the missing keywords, most important first, and ask which ones I really have.`
    : `Use ObairGo to write my ATS resume, cover letter and email for this job: ${job}\nCall get_writing_brief, follow its honesty rules and format exactly, and save with save_documents. Then tell me the tailored resume's match and anything I should check.`;
}

const named = job => `“${job.role} at ${job.company}” (ObairGo job id ${job.id})`;
const fileNames = { resume: 'ATS resume', letter: 'cover letter', email: 'email draft' };

// The message "Do this in Claude" copies (D80), and "Read it in Claude" for the resume (D82).
export function claudeMessage(action, job, which = []) {
  if (action === 'resume') return 'Use ObairGo to read my uploaded resume and fill my profile with ObairGo’s reading rules.';
  if (action === 'analyze') return `Use ObairGo to analyze my job ${named(job)} and save the analysis.`;
  const kinds = which.filter(kind => fileNames[kind]);
  if (!kinds.length || kinds.length === 3) return `Use ObairGo to write my ATS resume, cover letter and email for ${named(job)} and save them.`;
  return `Use ObairGo to rewrite my ${kinds.map(kind => fileNames[kind]).join(' and ')} for ${named(job)} and save it as a new version.`;
}

// Labels for the file and job markers (D78).
export const writerLabels = { claude: 'Written in Claude', ai: 'Written by AI' };
