<div align="center">

# ObairGo

**An open-source, AI-driven job portal that turns your resume into a tailored application for every job.**

*Obair* means "work". ObairGo gets you from a job link to a ready-to-send application.

`Status: 🛠️ Frontend workspace implemented — integrations pending`

</div>

---

## Run locally

```sh
npm install
npm run assets:download
npm run assets:check
npm run dev
```

Open [Home](http://127.0.0.1:3000) or [Dashboard](http://127.0.0.1:3000/dashboard). Use Node.js 20.9 or newer.

Implemented pages: Home, Dashboard, Jobs, Applications, Connectors, Profile, Appearance, onboarding and resume/letter/email editors. Navigation, manual job entry, search and filters, stage tracking, profile editing, document versions, TXT/JSON downloads, browser PDF printing and preferences work through a shared browser-local workspace. Initial jobs, profiles, scores and documents are labelled design examples.

**Production build and 11 unit tests passed.** AI, resume parsing, live board search and MongoDB are pending. API keys are not saved or sent; connector test buttons explain the missing backend. Resume selection saves metadata only. Browser storage is single-user and local to this browser; exports contain your profile and application text.

The original Dashboard SVGs are present. Typography uses Inter throughout, with the owner-provided page/section/card/body/label/button/stat scale. The Inter variable font and its OFL license are included locally. **255 additional original Figma SVGs still need downloading:** external DNS is blocked here. Localhost binding and Chrome launch are also restricted, so browser interaction and visual verification remain pending. Run the commands above in your normal terminal, then `npm run test:browser` with the server running. See [implementation status and checks](docs/IMPLEMENTATION.md).

## Why ObairGo?

Job hunting means rewriting the same resume over and over, guessing which keywords an ATS wants, and keeping track of dozens of applications. ObairGo does the repetitive parts with AI you control:

- **Your resume, understood.** Upload it once; ObairGo parses it into a clean profile and asks AI to fill the gaps.
- **Bring your own AI.** Connect your own ChatGPT (OpenAI) or Claude (Anthropic) key. Your data goes only to the provider you choose.
- **Know your match.** Paste a job link, or paste the job description directly if the link cannot be read. See which requirements your resume supports and which relevant keywords are missing. The match score measures how closely your resume aligns with the job description. It does not estimate your chance of being hired.
- **One click to tailor.** Generate an ATS-friendly resume and a cover letter for that exact job using your actual skills and experience.
- **Everything in one place.** Each job gets its own application folder: the match report, tailored resume, cover letter, recruiter email and apply link.
- **Find jobs too.** Search job boards through Apify and send any result straight into the flow.

## Roadmap

### Phase 0: Design
- [x] Design system: color and size tokens, type scale, icons, components
- [x] First design (v0.1) for Phase 1 and Phase 2, reviewed
- [x] White and gradient foundations, Home, Welcome, Connect AI and Upload resume designs
- [x] Initial Dashboard, Jobs and Add job (paste link / search) designs
- [x] Light **left sidebar**: Dashboard, Jobs, Applications, Connectors; profile via avatar
- [x] Profile review, manual job entry, Applications, Connectors, Appearance and document editors
- [x] 20 feedback states, 15 mobile layouts, a compact sidebar layout and a Dark dashboard; visually reviewed
- [x] Owner requested incremental Next.js implementation from the Figma draft
- [ ] Final design refinements and sign-off

### Phase 1: AI profile
- [ ] Connect ChatGPT and/or Claude with your own API key (required)
- [ ] Upload a resume (PDF/DOCX) and parse it into profile fields
- [ ] AI fills fields the parser missed, with clear "from resume / AI-filled / empty" labels
- [ ] Review and save the profile to local MongoDB

### Phase 2: Job match and tailored applications
- [ ] Add a job by pasting its link, with a manual job-description fallback if the link cannot be read
- [ ] Extract and rank ATS keywords from the job post
- [ ] Show a resume-to-job alignment score, matched requirements and ranked missing keywords. The score does not predict hiring outcomes.
- [ ] Generate an ATS-friendly resume for the job
- [ ] Generate a cover letter and a recruiter email draft for the job
- [ ] Show the recruiter email when the post has one
- [ ] One place per job: match, files, stage (Saved → Applied → Interview → Offer → Rejected)
- [ ] Job search via Apify MCP: LinkedIn, Indeed, Naukri, Google Jobs, Apna and more

## Design-first workflow

The complete editable design draft is ready for review: **17 core desktop screens, 3 supporting dialogs, 20 feedback states, 15 mobile layouts, 1 compact-sidebar layout and 1 Dark dashboard**. The public website keeps its own top navigation. The owner has now requested incremental Next.js implementation. The full frontend page set is coded; a wired Figma prototype has not been created. See the implementation status above for verification limits.

[Start the Figma review](https://www.figma.com/design/HJJKUUIRrCk6Wpf1u6iXbo?node-id=51-6910) · [Dashboard](https://www.figma.com/design/HJJKUUIRrCk6Wpf1u6iXbo?node-id=24-532).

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
- [Implementation progress](docs/IMPLEMENTATION.md)
- [Product requirements](docs/REQUIREMENTS.md)
- [Product design](docs/DESIGN.md): current screen inventory, sidebar direction and remaining design work

## Contributing

ObairGo is being implemented one module at a time from its Figma design. Ideas, feedback and issues are welcome.

## License

Apache License 2.0. The license file will be added before the first public release.
