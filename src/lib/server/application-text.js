// The text around the AI's writing (D69, D71): the facts it may use, and the header and signature ObairGo adds.
// Used by the API path (jobs.js) and by Claude through the MCP connector (D78), so both produce the same files.

const span = e => [e.start, e.current ? 'Present' : e.end].filter(Boolean).join(' – ');

// Everything the writer may use, without contact details or CTC (D49, D69): ObairGo adds the name and contact line.
export function resumeFacts(profile) {
  const lines = [];
  const add = (label, value) => { if (value) lines.push(`${label}: ${value}`); };
  add('Headline', profile.headline);
  add('Total experience', profile.totalExperience);
  add('Summary', profile.summary);
  if (profile.skillGroups.length) lines.push(`Skills:\n${profile.skillGroups.map(g => `- ${g.name}: ${g.skills.join(', ')}`).join('\n')}`);
  else add('Skills', profile.skills.join(', '));
  for (const e of profile.experience) lines.push(`Role: ${[e.title, e.company].filter(Boolean).join(', ')} | ${span(e)} | ${e.location || ''}${e.bullets.length ? `\n${e.bullets.map(b => `- ${b}`).join('\n')}` : ''}`);
  for (const e of profile.projects) lines.push(`Project: ${[e.name, e.role].filter(Boolean).join(', ')} | ${span(e)}${e.link ? ` | ${e.link}` : ''}${e.bullets.length ? `\n${e.bullets.map(b => `- ${b}`).join('\n')}` : ''}`);
  for (const e of profile.education) lines.push(`Education: ${[e.degree, e.school].filter(Boolean).join(', ')} | ${span(e)}${e.location ? ` | ${e.location}` : ''}${e.grade ? ` | Grade: ${e.grade}` : ''}`);
  for (const e of profile.certifications) lines.push(`Certification: ${[e.name, e.issuer].filter(Boolean).join(', ')}${e.date ? ` | ${e.date}` : ''}`);
  add('Languages', profile.languages.join(', '));
  return lines.join('\n');
}

// The name, title and contact lines at the top of the resume and the letter (D71).
export function headerLines(profile) {
  const title = profile.headline || profile.experience.find(e => e.current)?.title || profile.experience[0]?.title || '';
  const contact = [profile.location, profile.email, profile.phone, profile.linkedin, profile.portfolio, profile.github].filter(Boolean).join(' | ');
  return [profile.name || 'Your name', title.slice(0, 120), contact].filter(Boolean);
}

const tidy = value => String(value || '').replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
export function assembleResume(profile, body) {
  const lines = tidy(body).split('\n');
  // Anything the model wrote above the first heading (a name, a contact line) is replaced by the profile's own.
  const first = lines.findIndex(line => /^[A-Z][A-Z &/]{2,}$/.test(line.trim()));
  return `${headerLines(profile).join('\n')}\n\n${(first > 0 ? lines.slice(first) : lines).join('\n')}`;
}
const signOff = /\n*(Sincerely|Yours sincerely|Yours faithfully|Best regards|Kind regards|Warm regards|Regards),?\s*$/i;
export function assembleLetter(profile, body) {
  // Any sign-off the writer added is replaced by ObairGo's own, so there is never a second one.
  const letter = tidy(body).replace(signOff, '');
  return `${headerLines(profile).join('\n')}\n\n${letter}\n\nSincerely,\n${profile.name || 'Your name'}`;
}
export function assembleEmail(profile, body) {
  const email = tidy(body).replace(signOff, '');
  return `${email}\n\nBest regards,\n${[profile.name || 'Your name', profile.phone].filter(Boolean).join('\n')}`;
}
