<div align="center">

<img src="docs/screenshots/banner.webp" alt="ObairGo: dashboard, Home page and mobile job match" width="100%"/>

# ObairGo

**An open-source, local-first AI job workspace that turns one resume into a tailored application for every job.**

*Obair* means "work" in Irish. ObairGo takes you from a job link to a ready-to-send resume, cover letter and recruiter email, written only from your real experience.

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-local-47A248?logo=mongodb&logoColor=white)
![MCP](https://img.shields.io/badge/MCP-Claude%20Desktop%20extension-0b3a2a)
![OpenAI and Anthropic](https://img.shields.io/badge/AI-OpenAI%20%7C%20Anthropic-412991)
![Tests](https://img.shields.io/badge/tests-77%20passing-16875f)
![License](https://img.shields.io/badge/license-Apache--2.0-blue)

[Features](#features) · [Screenshots](#screenshots) · [How it works](#how-it-works) · [Architecture](#architecture) · [Engineering highlights](#engineering-highlights) · [Run it locally](#run-it-locally)

</div>

---

## The problem

Job hunting means rewriting the same resume again and again, guessing which keywords an applicant tracking system (ATS) wants, and losing track of dozens of applications. Most "AI resume" tools solve this by sending your data to their servers and inventing achievements you never had.

## The approach

ObairGo runs **on your own computer**, works with **the AI you already use** (Claude, GPT or an Anthropic key) and follows one strict rule: **the AI may only use facts from your profile.** It never invents an employer, a title, a date, a degree or a number.

## Features

| | |
| --- | --- |
| **Resume to profile** | Upload a PDF or DOCX. Your AI reads it into a structured profile and labels every value: *from resume*, *AI suggestion* or *needs you*. You check every field before it is saved. |
| **Paste a job link** | ObairGo reads the job page on your computer (free when the page has standard job data), pulls out role, company and keywords, and falls back to a pasted description for sites that block reading. |
| **Explainable match** | ATS keywords ranked by importance, where your profile shows each one, a weighted match %, the years and degree asked for, and the missing keywords, most important first. A guide to resume fit, not a hiring prediction. |
| **Tailored files in one click** | An ATS-friendly resume, a cover letter and a recruiter email for that exact job, with version history and DOCX / PDF export made locally. |
| **Bring your own AI** | Paste an OpenAI or Anthropic key: it is tested, encrypted and every text model is listed with its price. *Automatic* picks the cheapest model that can do each task, and the cost is shown before every AI step. |
| **No API key? Use Claude Desktop** | One click installs ObairGo's MCP extension. Claude reads your resume, analyses jobs and writes files with ObairGo's rules, on your Claude plan, and the web app updates by itself. |
| **One workspace per job** | Match, files, recruiter email and stage (Saved → Applied → Interview → Offer → Rejected) in one place, with a dashboard of your pipeline. |
| **Yours to keep** | Profile, jobs and files live in MongoDB on your machine. Light, dark and accent themes; keyboard-friendly and reduced-motion aware. |

## Screenshots

> All screenshots use a fictional sample workspace (*Anjali Menon*, *Northwind*); they are made with `npm run screenshots`, which runs against a throw-away database.

### The app

| Dashboard | Job match |
| --- | --- |
| <img src="docs/screenshots/dashboard.webp" alt="Dashboard with pipeline, match and files" /> | <img src="docs/screenshots/jobs-match.webp" alt="Job with resume match ring and ATS keywords" /> |
| **Tailored resume editor** | **Application library** |
| <img src="docs/screenshots/document-editor.webp" alt="Resume editor with writing preferences and versions" /> | <img src="docs/screenshots/applications.webp" alt="Library of tailored resumes, letters and emails" /> |
| **Profile review** | **Connectors and cost control** |
| <img src="docs/screenshots/profile.webp" alt="Profile with source labels on every field" /> | <img src="docs/screenshots/connectors.webp" alt="AI providers, Claude Desktop connector and usage" /> |
| **Onboarding** | **Appearance** |
| <img src="docs/screenshots/onboarding.webp" alt="Onboarding step to connect your AI" /> | <img src="docs/screenshots/appearance.webp" alt="Theme and accent settings" /> |

### On a phone

<p align="center">
  <img src="docs/screenshots/mobile-home.webp" alt="Home on a phone" width="30%" />&nbsp;
  <img src="docs/screenshots/mobile-dashboard.webp" alt="Dashboard on a phone" width="30%" />&nbsp;
  <img src="docs/screenshots/mobile-jobs.webp" alt="Job match on a phone" width="30%" />
</p>

### The public website

<img src="docs/screenshots/home-hero.webp" alt="Home page hero with job link box" />

<details>
<summary><b>More of the Home page</b></summary>

<img src="docs/screenshots/home-how-it-works.webp" alt="How it works" />
<img src="docs/screenshots/home-what-it-does.webp" alt="What ObairGo does for you" />
<img src="docs/screenshots/home-connect-ai.webp" alt="Bring the AI you already use" />
<img src="docs/screenshots/home-questions.webp" alt="Questions with answer panel" />
<img src="docs/screenshots/home-footer.webp" alt="Footer with setup commands" />

</details>

## How it works

```mermaid
flowchart LR
  A[Upload resume<br/>PDF or DOCX] --> B[AI reads it into<br/>a profile you check]
  C[Paste a job link] --> D[Role, company<br/>and ATS keywords]
  B --> E{Match %<br/>and missing keywords}
  D --> E
  E --> F[Confirm only skills<br/>you really have]
  F --> G[Tailored resume,<br/>cover letter, email]
  G --> H[Export DOCX / PDF<br/>and track the stage]
```

## Architecture

```mermaid
flowchart TB
  subgraph PC[Your computer]
    UI[Next.js 16 + React 19<br/>web app] -->|route handlers /api| API[Server modules<br/>jobs · resume · AI · export]
    API --> DB[(MongoDB<br/>profile, jobs, files<br/>GridFS resumes)]
    MCP[ObairGo MCP server<br/>14 tools, stdio] --> DB
    CD[Claude Desktop] <-->|.mcpb extension| MCP
  end
  API -->|your key, AES-256-GCM at rest| AI[(OpenAI / Anthropic APIs)]
  UI -. live refresh .-> DB
```

Everything except the AI call stays on your machine. Claude Desktop and the web app share one database, so what Claude saves appears in the open page within seconds.

## Engineering highlights

- **Local-first and private by design.** Single-user app bound to `127.0.0.1`; only localhost MongoDB addresses are accepted. Email and phone are kept out of what Claude reads.
- **Secrets done properly.** API keys are encrypted with **AES-256-GCM** using a key generated on first run (`.env.local`, git-ignored); the UI never shows a saved key again.
- **Cost-aware model routing.** Model lists and prices are refreshed daily (Anthropic's price list and LiteLLM's public data). *Automatic* chooses the cheapest model that can read PDFs / return JSON for reading, and a good-quality one for writing; it tests a new choice with a tiny request, falls back to the other provider when one has no credit, and warns at 80% of a monthly limit.
- **Honest AI.** Prompts and post-checks forbid invented facts; AI-suggested text is labelled, and the same resume file is never paid for twice.
- **MCP integration.** A Model Context Protocol server (14 tools: read resume, analyse a job, write and save documents, track stages…) packaged as a one-click `.mcpb` Claude Desktop extension.
- **Documents made locally.** DOCX with `docx`, PDF with PDFKit and an embedded font, A4 one-column ATS layout.
- **Quality.** 77 Node test cases (`npm test`), an end-to-end Playwright check against a throw-away database (`npm run test:browser`), production builds checked on every change, accessible markup (labels, live regions, keyboard tabs, reduced motion).
- **Design-first.** Every screen was designed in Figma first (17 desktop screens, 20 feedback states, 15 mobile layouts), then built page by page. Home images are resized WebP: the whole Home page loads about 1 MB of images.

## Tech stack

| Layer | Choice |
| --- | --- |
| App | Next.js 16 (App Router, JavaScript), React 19, plain CSS with design tokens |
| Data | MongoDB 7 driver, resume files in GridFS |
| AI | OpenAI and Anthropic SDKs with the user's own keys, or Claude Desktop through MCP |
| MCP | `@modelcontextprotocol/server` (stdio), packaged as `.mcpb` |
| Files | pdf.js and mammoth to read; docx and PDFKit to write |
| Testing | `node:test`, Playwright |
| Design | Figma |

## Run it locally

You need **Node.js 22+** and **MongoDB Community Server** running on this computer.

```sh
brew services start mongodb-community   # macOS; on Linux: sudo systemctl start mongod
nvm use
npm install
npm run assets:download
npm run dev
```

Open <http://127.0.0.1:3000>. On first start ObairGo creates `.env.local` with `OBAIRGO_SECRET_KEY`, the key that encrypts your API keys. Keep a copy: without it saved keys must be pasted again.

| Script | What it does |
| --- | --- |
| `npm run dev` | Development server on 127.0.0.1:3000 |
| `npm test` | Unit tests |
| `npm run test:browser` | End-to-end check with its own server and database |
| `npm run screenshots` | Rebuilds the README screenshots from fictional sample data |
| `npm run assets:check` | Confirms all design assets are present |

<details>
<summary><b>Feature details</b></summary>

#### Pages and data

Implemented pages: Home, Dashboard, Jobs, Applications, Connectors, Profile, Appearance, onboarding and resume/letter/email editors. Navigation, adding jobs by link or by hand, search and filters, stage tracking, profile editing, document versions, DOCX/PDF/TXT downloads and preferences work and are saved in MongoDB. A new workspace starts empty and opens onboarding; nothing is pre-filled. Data from an earlier browser-only version moves into the database once, automatically.

#### AI providers and cost control

paste an OpenAI or Anthropic API key; ObairGo tests it by listing your models and saves it encrypted only if it works. Every text model your key can use is listed with its price. Each task (reading, writing) uses **Automatic (cheapest)** unless you pick a model: reading takes the cheapest model that reads PDFs and returns JSON, writing the cheapest good-quality model. A new choice is tested with a tiny request first; if one provider has no credit, Automatic uses the other. Model lists and prices are checked once a day, and you are told when a cheaper model takes over. Prices come from Anthropic's price list and LiteLLM's public price list (MIT licence); you can set your own price for any model. **Usage and limits** shows this month's estimated spend and lets you set a monthly limit that warns at 80%. API usage is billed by the provider and is separate from ChatGPT or Claude free, Plus and Pro plans.

#### Resume reading

upload a PDF or DOCX (up to 10 MB). Your reading model reads the whole file (PDF pages are sent as they are, so layout and scanned pages are read too) and fills a structured profile: contact details, experience, education, projects, certifications, skills, languages and job preferences. Every value shows where it came from. The AI may only suggest a headline, a summary and skill groups, marked "AI suggestion"; it never invents employers, titles, dates, degrees or numbers. The usual cost is shown before you upload, and the same file is never paid for twice. Uploading a new resume later shows what changed per section, and your own edits stay unless you choose the new version. Without a connected AI the file is still kept and you enter your details by hand. Current and expected CTC are stored for application forms but never appear in a generated resume; date of birth, gender, marital status and photos are not stored.

#### Job match and tailored files

paste a job link and ObairGo reads it on this computer (free when the page includes standard job data, otherwise your reading model reads it); you check the details before saving, and sites that block reading (LinkedIn, for example) ask you to paste the description. "Analyze" lists the job's keywords with their importance; ObairGo then shows where your profile has each one, the match (found weight ÷ total weight), and the years and degree asked for. Tick "I have this" for skills you really have. "Generate documents" writes an ATS resume, a cover letter and a recruiter email in one request, only from your profile's facts; each can be rewritten on its own, and the tailored resume's match is shown. Download the resume and letter as DOCX or PDF (A4, one column), made on this computer. The cost is shown on every AI button.

#### Claude Desktop without an API key

in onboarding step 1 choose the **MCP connectors** tab (or open Connectors) and click **Connect ObairGo to Claude**, open the downloaded `obairgo.mcpb` (double-click, or drag it into Claude Desktop) and click Install. Claude Desktop then starts ObairGo's MCP server from this folder whenever it runs, and the card turns "Connected". Ask Claude, for example, "List my saved jobs in ObairGo", or click **Do this in Claude** on a job: ObairGo copies a short message for that job and opens Claude; paste it into a new chat. The same happens when your saved API key cannot run, for example when the account has no API credit. What Claude saves shows up in the open ObairGo page within a few seconds. ObairGo must stay in this folder with MongoDB running; if you move the folder, download the extension again. claude.ai in a browser and ChatGPT cannot use this local extension.

</details>

## Project structure

```
src/
  app/                 Next.js routes: Home, dashboard, jobs, applications, documents, profile, connectors, onboarding
    api/               Route handlers: workspace, jobs, resume, documents, ai, mcp, health
  components/          UI by area: home, dashboard, jobs, documents, onboarding, profile, settings, ui
  lib/                 Client logic: workspace state, job match, profile, dashboard data
    server/            Server-only: MongoDB store, AI providers, prompts, pricing, encryption, DOCX/PDF export, MCP server
mcp/                   Claude Desktop extension entry point
scripts/               Asset download, browser check, README screenshots
tests/                 node:test suites
docs/                  Requirements, design and implementation notes, screenshots
```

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

## Project docs

- [Project context](PROJECT_CONTEXT.md): status, every decision and the design system in one file
- [Implementation progress](docs/IMPLEMENTATION.md)
- [Product requirements](docs/REQUIREMENTS.md)
- [Product design](docs/DESIGN.md)

## License

[Apache License 2.0](LICENSE).

Model prices and model facts come in part from [LiteLLM](https://github.com/BerriAI/litellm)'s public price list (MIT licence). DOCX files are made with [docx](https://github.com/dolanmiu/docx) (MIT) and PDF files with [PDFKit](https://github.com/foliojs/pdfkit) (MIT), using the [Arimo](https://github.com/googlefonts/Arimo) font (SIL Open Font License 1.1, packaged by Fontsource). The Claude connector uses the [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) (Apache-2.0) and [zod](https://github.com/colinhacks/zod) (MIT); the extension file is made with [JSZip](https://github.com/Stuk/jszip) (MIT, dual-licensed with GPL-3.0). Home page photos come from Unsplash and image generation; see [public/home/CREDITS.md](public/home/CREDITS.md).
