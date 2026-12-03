<div align="center">

# ObairGo

**An open-source, AI-driven job portal that turns your resume into a tailored application for every job.**

*Obair* means "work". ObairGo gets you from a job link to a ready-to-send application.

`Status: 🎨 Design phase`

</div>

---

## Why ObairGo?

Job hunting means rewriting the same resume over and over, guessing which keywords an ATS wants, and keeping track of dozens of applications. ObairGo does the repetitive parts with AI you control:

- **Your resume, understood.** Upload it once; ObairGo parses it into a clean profile and asks AI to fill the gaps.
- **Bring your own AI.** Connect your own ChatGPT (OpenAI) or Claude (Anthropic) key. Your data goes only to the provider you choose.
- **Know your match.** Paste a job link and see how well you fit, which ATS keywords you hit, and which ones you are missing.
- **One click to tailor.** Generate an ATS-friendly resume and a cover letter for that exact job.
- **Everything in one place.** Each job gets its own application folder: the match report, tailored resume, cover letter, recruiter email and apply link.
- **Find jobs too.** Search job boards through Apify and send any result straight into the flow.

## Roadmap

### Phase 0: Design
- [x] Design system: color and size tokens, type scale, icons, components
- [x] First design (v0.1) for Phase 1 and Phase 2, reviewed
- [ ] Redesign v0.2: white and gradient look, top navigation, Home page, Jobs with per-job tabs (in progress)
- [ ] Design review and sign-off

### Phase 1: AI profile
- [ ] Connect ChatGPT and/or Claude with your own API key (required)
- [ ] Upload a resume (PDF/DOCX) and parse it into profile fields
- [ ] AI fills fields the parser missed, with clear "from resume / AI-filled / empty" labels
- [ ] Review and save the profile to local MongoDB

### Phase 2: Job match and tailored applications
- [ ] Add a job by pasting its link
- [ ] Extract and rank ATS keywords from the job post
- [ ] Match % between your profile and the job, with ranked missing keywords
- [ ] Generate an ATS-friendly resume for the job
- [ ] Generate a cover letter and a recruiter email draft for the job
- [ ] Show the recruiter email when the post has one
- [ ] One place per job: match, files, stage (Saved → Applied → Interview → Offer → Rejected)
- [ ] Job search via Apify MCP: LinkedIn, Indeed, Naukri, Google Jobs, Apna and more

## Tech stack

| Layer | Choice |
| --- | --- |
| App | Next.js (JavaScript), single-user, runs locally |
| Database | MongoDB (local) |
| AI | OpenAI and Anthropic APIs, with the user's own keys |
| Job search | Apify, via MCP |
| Design | Figma |

## Project docs

- [Project context](PROJECT_CONTEXT.md): start here. Everything about the project in one file: status, decisions, design system, open questions, next steps
- [Product requirements](docs/REQUIREMENTS.md)
- [Product design](docs/DESIGN.md): design v0.1 (superseded; being rewritten for v0.2)

## Contributing

ObairGo is at the design stage. Ideas, feedback and issues are welcome. Contribution guidelines will be added when development starts.

## License

Apache License 2.0. The license file will be added before the first public release.
