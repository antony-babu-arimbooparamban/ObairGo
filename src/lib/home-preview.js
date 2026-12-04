// Fictional data for the public Home page's product illustration only.
// The real workspace starts empty (D17); nothing here is ever shown as the user's own data.

const recentJobs = [
  { id: 'northwind', role: 'Frontend Engineer', company: 'Northwind', location: 'Remote', stage: 'Applied', match: 78, files: 3, updated: '2h ago', url: 'https://careers.northwind.example/jobs/frontend-engineer' },
  { id: 'brightwave', role: 'Full-stack Developer', company: 'Brightwave', location: 'Kochi', stage: 'Interview', match: 88, files: 3, updated: 'Yesterday' },
  { id: 'lumen', role: 'Product Designer', company: 'Lumen Labs', location: 'Bengaluru', stage: 'Saved', match: 64, files: 0, updated: '2d ago' },
  { id: 'kestrel', role: 'React Native Developer', company: 'Kestrel Health', location: 'Hybrid', stage: 'Applied', match: 72, files: 2, updated: '3d ago' },
  { id: 'orbitly', role: 'UI Engineer', company: 'Orbitly', location: 'Chennai', stage: 'Rejected', match: 58, files: 2, updated: '5d ago' },
];

const previewProfile = {
  name: 'Anjali Menon', email: 'anjali@portfolio.example', phone: '+91 90000 00000', location: 'Kochi, Kerala',
  headline: 'Frontend engineer focused on accessible interfaces',
  summary: 'Frontend engineer with four years of experience building React applications and reusable UI systems. Focused on accessibility, clear interfaces and reliable delivery.',
  skills: 'React, TypeScript, Next.js, CSS, Accessibility, Jest, REST APIs, Git, Figma',
  experience: 'Frontend Engineer · Northbank Studio · 2022–Present\nBuilt reusable React interfaces and improved accessibility across customer workflows.',
  education: 'BSc Computer Science · Westbridge College · 2018–2021',
  projects: 'Component library · React + TypeScript\nA reusable accessible UI library with documented components.',
  certifications: '', languages: 'English, Malayalam', portfolio: 'https://portfolio.example', github: 'https://github.example/anjali', noticePeriod: '', workMode: 'Remote / Hybrid', reviewed: false,
};

const description = 'Northwind is hiring a Frontend Engineer to build customer-facing product interfaces. Own features end to end in React and TypeScript on a Next.js app, work closely with design on a reusable design system, and integrate a GraphQL API.\n\nRequirements\n• 3–5 years building production web apps with React and TypeScript\n• Experience with Next.js and server-side rendering\n• Testing with Jest and Playwright\n• Care for accessibility and performance\n• Nice to have: Storybook, AWS and a component library you shipped';

function resumeText(profile = previewProfile) {
  return `${profile.name.toUpperCase()}\n${profile.headline}\n${profile.location} · ${profile.email}\n\nSUMMARY\n${profile.summary}\n\nSKILLS\n${profile.skills}\n\nEXPERIENCE\n${profile.experience}\n\nPROJECTS\n${profile.projects}\n\nEDUCATION\n${profile.education}\n\nLANGUAGES\n${profile.languages}`;
}

export function previewWorkspace() {
  const extra = [
    { id: 'tidewater', role: 'Senior Frontend Developer', company: 'Tidewater Systems', location: 'Pune', stage: 'Applied', match: 81, files: 0, updated: '1w ago' },
    { id: 'pinecrest', role: 'Frontend Developer', company: 'Pinecrest', location: 'Remote', stage: 'Offer', match: 90, files: 0, updated: '2w ago' },
    { id: 'monsoon', role: 'Web Developer', company: 'Monsoon Labs', location: 'Kochi', stage: 'Saved', match: 69, files: 0, updated: '2w ago' },
  ];
  const jobs = [...recentJobs, ...extra].map(job => ({ ...job, sample: true, description: job.id === 'northwind' ? description : `${job.company} is looking for a ${job.role}. This is a sample job from the product design.`, email: job.id === 'northwind' ? 'hiring@northwind.example' : '', salary: job.id === 'northwind' ? '₹28–36 LPA' : '', confirmed: job.id === 'northwind' ? ['GraphQL', 'Storybook'] : [], activity: [{ text: `Sample job marked ${job.stage}`, at: 'Design example' }], files: 0 }));
  const docs = [
    ['resume-northwind', 'northwind', 'ATS resume', resumeText()],
    ['letter-northwind', 'northwind', 'Cover letter', 'Dear Hiring Team,\n\nI’m applying for the Frontend Engineer role at Northwind. Your focus on accessible product interfaces matches the kind of work I enjoy: building React applications that are clear, reliable and easy to use.\n\nIn my current role, I build reusable components, collaborate with designers and backend developers, and support delivery with component tests. My experience with React, TypeScript and accessible UI patterns would help me contribute to your team.\n\nI would welcome a conversation about the role. Thank you for considering my application.\n\nKind regards,\nAnjali Menon'],
    ['email-northwind', 'northwind', 'Email draft', 'Hi Northwind hiring team,\n\nI’m interested in the Frontend Engineer role. I have four years of experience building React interfaces with TypeScript, with a focus on reusable components and accessibility.\n\nI’ve prepared a resume and a short cover letter for the role. I would be glad to discuss how my experience fits your team.\n\nThank you,\nAnjali Menon'],
    ['resume-brightwave', 'brightwave', 'ATS resume', resumeText()],
    ['letter-brightwave', 'brightwave', 'Cover letter', 'Dear Brightwave Hiring Team,\n\nI’m interested in your Full-stack Developer role. Please review my resume for my React and TypeScript experience.\n\nThank you,\nAnjali Menon'],
  ].map(([id, jobId, type, text]) => ({ id, jobId, type, text, sample: true, version: 1, versions: [{ version: 1, text, at: 'Design example' }], recipient: jobId === 'northwind' ? 'hiring@northwind.example' : '', subject: `Application for ${jobs.find(j => j.id === jobId).role} — Anjali Menon`, updatedAt: '2026-12-03T10:00:00.000Z' }));
  return { version: 2, jobs, documents: docs, profile: { ...previewProfile }, profileSaved: false, preferences: { theme: 'light', accent: 'green', motion: 'system' }, servers: [], database: 'mongodb://127.0.0.1:27017/obairgo', resume: null };
}
