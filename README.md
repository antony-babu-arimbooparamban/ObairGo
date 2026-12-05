<div align="center">

# ObairGo

**An open-source, AI-driven job portal that turns your resume into a tailored application for every job.**

*Obair* means "work". ObairGo gets you from a job link to a ready-to-send application.

`Status: 🛠️ Frontend and local backend implemented — AI features pending`

</div>

---

## Run locally

You need **Node.js 22 or newer** and **MongoDB Community Server** running on this computer.

1. Start MongoDB. On macOS with Homebrew:

   ```sh
   brew services start mongodb-community
   ```

   On Linux: `sudo systemctl start mongod`. On Windows, start the MongoDB service from Services.

2. Install and run ObairGo:

   ```sh
   nvm use
   npm install
   npm run assets:download
   npm run assets:check
   npm run dev
   ```

Open [Home](http://127.0.0.1:3000) or [Dashboard](http://127.0.0.1:3000/dashboard). Data goes into the local database `obairgo`. To use another local database, set `MONGODB_URI` in `.env.local` (only localhost addresses are accepted).

On the first start ObairGo creates `.env.local` with `OBAIRGO_SECRET_KEY`, the key that encrypts your API keys. Keep a copy of it: without it, saved API keys cannot be read and must be pasted again. The file is git-ignored.

Implemented pages: Home, Dashboard, Jobs, Applications, Connectors, Profile, Appearance, onboarding and resume/letter/email editors. Navigation, adding jobs by link or by hand, search and filters, stage tracking, profile editing, document versions, DOCX/PDF/TXT downloads and preferences work and are saved in MongoDB. A new workspace starts empty and opens onboarding; nothing is pre-filled. Data from an earlier browser-only version moves into the database once, automatically.

Connectors: paste an OpenAI or Anthropic API key; ObairGo tests it by listing your models and saves it encrypted only if it works. Every text model your key can use is listed with its price. Each task (reading, writing) uses **Automatic (cheapest)** unless you pick a model: reading takes the cheapest model that reads PDFs and returns JSON, writing the cheapest good-quality model. A new choice is tested with a tiny request first; if one provider has no credit, Automatic uses the other. Model lists and prices are checked once a day, and you are told when a cheaper model takes over. Prices come from Anthropic's price list and LiteLLM's public price list (MIT licence); you can set your own price for any model. **Usage and limits** shows this month's estimated spend and lets you set a monthly limit that warns at 80%. API usage is billed by the provider and is separate from ChatGPT or Claude free, Plus and Pro plans.

Resume: upload a PDF or DOCX (up to 10 MB). Your reading model reads the whole file (PDF pages are sent as they are, so layout and scanned pages are read too) and fills a structured profile: contact details, experience, education, projects, certifications, skills, languages and job preferences. Every value shows where it came from. The AI may only suggest a headline, a summary and skill groups, marked "AI suggestion"; it never invents employers, titles, dates, degrees or numbers. The usual cost is shown before you upload, and the same file is never paid for twice. Uploading a new resume later shows what changed per section, and your own edits stay unless you choose the new version. Without a connected AI the file is still kept and you enter your details by hand. Current and expected CTC are stored for application forms but never appear in a generated resume; date of birth, gender, marital status and photos are not stored.

Jobs: paste a job link and ObairGo reads it on this computer (free when the page includes standard job data, otherwise your reading model reads it); you check the details before saving, and sites that block reading (LinkedIn, for example) ask you to paste the description. "Analyze" lists the job's keywords with their importance; ObairGo then shows where your profile has each one, the match (found weight ÷ total weight), and the years and degree asked for. Tick "I have this" for skills you really have. "Generate documents" writes an ATS resume, a cover letter and a recruiter email in one request, only from your profile's facts; each can be rewritten on its own, and the tailored resume's match is shown. Download the resume and letter as DOCX or PDF (A4, one column), made on this computer. The cost is shown on every AI button.

Claude, without an API key: in onboarding step 1 choose the **MCP connectors** tab (or open Connectors) and click **Connect ObairGo to Claude**, open the downloaded `obairgo.mcpb` (double-click, or drag it into Claude Desktop) and click Install. Claude Desktop then starts ObairGo's MCP server from this folder whenever it runs, and the card turns "Connected". Ask Claude, for example, "List my saved jobs in ObairGo", or click **Do this in Claude** on a job: ObairGo copies a short message for that job and opens Claude; paste it into a new chat. The same happens when your saved API key cannot run, for example when the account has no API credit. What Claude saves shows up in the open ObairGo page within a few seconds. ObairGo must stay in this folder with MongoDB running; if you move the folder, download the extension again. claude.ai in a browser and ChatGPT cannot use this local extension.

**Production build, 75 unit tests and the browser check (`npm run test:browser`) pass.** Live job-board search is next. Exports contain your profile and application text.

All 321 original Figma SVGs are present. Typography uses Inter throughout, in the app and in the Figma file; app page titles are 28 px. The Inter variable font and its OFL license are included locally. `npm run test:browser` starts its own server with a temporary database and removes it afterwards. See [implementation status and checks](docs/IMPLEMENTATION.md).

## Why ObairGo?

Job hunting means rewriting the same resume over and over, guessing which keywords an ATS wants, and keeping track of dozens of applications. ObairGo does the repetitive parts with AI you control:

- **Your resume, understood.** Upload it once; ObairGo parses it into a clean profile and asks AI to fill the gaps.
- **Bring your own AI.** Connect your own ChatGPT (OpenAI) or Claude (Anthropic) key. Your data goes only to the provider you choose.
- **Or use it in Claude, no API key.** One click in onboarding or on Connectors downloads the ObairGo extension for Claude Desktop. Claude then reads your resume (your email and phone stay on this computer), your jobs, analyzes them and writes your files with ObairGo's rules, using your Claude plan, and the web app shows the results by itself.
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
- [x] Local MongoDB storage, with a one-time move of earlier browser data
- [x] Connect ChatGPT and/or Claude with your own API key: tested, stored encrypted, models listed live
- [x] Every OpenAI and Anthropic text model, "Automatic (cheapest)" per task or your own choice; see estimated usage and set a monthly limit
- [x] Upload a resume (PDF/DOCX) and parse it into a structured profile with your reading model
- [x] Clear "from resume / AI suggestion / needs you" labels; AI suggests only headline, summary and skill groups
- [x] Compare a new resume with your profile section by section; rewrite the summary with AI
- [x] Review and save the profile to local MongoDB

### Phase 2: Job match and tailored applications
- [x] Add a job by pasting its link, with a manual job-description fallback if the link cannot be read
- [x] Extract and rank ATS keywords from the job post
- [x] Show a resume-to-job alignment score, matched requirements and ranked missing keywords. The score does not predict hiring outcomes.
- [x] Generate an ATS-friendly resume for the job
- [x] Generate a cover letter and a recruiter email draft for the job
- [x] Show the recruiter email when the post has one
- [x] One place per job: match, files, stage (Saved → Applied → Interview → Offer → Rejected)
- [x] Use ObairGo in Claude Desktop without an API key (MCP extension, "Do this in Claude")
- [x] Onboarding tabs "MCP connectors" and "API keys", resume reading in Claude, a Home page that explains ObairGo
- [ ] Job search via Apify MCP: LinkedIn, Indeed, Naukri, Google Jobs, Apna and more (in Claude today through Apify's own connector)
- [ ] ChatGPT, when OpenAI opens write tools to more plans

## Design-first workflow

The complete editable design draft is ready for review: **17 core desktop screens, 3 supporting dialogs, 20 feedback states, 15 mobile layouts, 1 compact-sidebar layout and 1 Dark dashboard**. The public website keeps its own top navigation. The owner has now requested incremental Next.js implementation. The full frontend page set is coded; a wired Figma prototype has not been created. See the implementation status above for verification limits.

[Start the Figma review](https://www.figma.com/design/HJJKUUIRrCk6Wpf1u6iXbo?node-id=51-6910) · [Dashboard](https://www.figma.com/design/HJJKUUIRrCk6Wpf1u6iXbo?node-id=24-532).

## Tech stack

| Layer | Choice |
| --- | --- |
| App | Next.js (JavaScript), single-user, runs locally on Node.js 22+ |
| Database | MongoDB (local), official Node.js driver; resume files in GridFS |
| AI | OpenAI and Anthropic APIs, with the user's own keys; or Claude Desktop through ObairGo's MCP extension |
| MCP | MCP TypeScript SDK (stdio), packaged as a `.mcpb` Claude Desktop extension |
| Resume text | pdf.js (PDF) and mammoth (DOCX), extracted locally |
| Files | docx (DOCX) and pdfkit (PDF, Arimo font embedded), made locally |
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

Model prices and model facts come in part from [LiteLLM](https://github.com/BerriAI/litellm)'s public price list (MIT licence). DOCX files are made with [docx](https://github.com/dolanmiu/docx) (MIT) and PDF files with [PDFKit](https://github.com/foliojs/pdfkit) (MIT), using the [Arimo](https://github.com/googlefonts/Arimo) font (SIL Open Font License 1.1, packaged by Fontsource). The Claude connector uses the [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) (Apache-2.0) and [zod](https://github.com/colinhacks/zod) (MIT); the extension file is made with [JSZip](https://github.com/Stuk/jszip) (MIT, dual-licensed with GPL-3.0).
