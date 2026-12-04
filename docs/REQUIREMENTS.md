# ObairGo — Product Requirements

> Status: **Incremental implementation authorized.** The owner requested Next.js code from the Figma draft, one module at a time. The frontend page set is implemented. Build and unit tests pass; backend integration and browser/visual verification remain pending. See [IMPLEMENTATION.md](IMPLEMENTATION.md).

ObairGo is an open-source, AI-driven job portal. The user brings their own AI key (OpenAI ChatGPT or Anthropic Claude), and ObairGo uses it to understand their resume, match it against real job posts, and build a tailored application for each job.

---

## Guiding principles

- **Simple first.** Plain JavaScript stack, a local MongoDB, no hosted database or auth platform.
- **Bring your own AI.** Every AI call runs on the user's own ChatGPT or Claude key. Connecting one is required.
- **Optimized data.** MongoDB documents are shaped for the reads the app makes most (profile, job analysis, application package), not as a raw dump.
- **Open source from day one.** Every change is committed and documented.

---

## Phase 1 — AI profile from a resume

### 1.1 Connect an AI provider (required)
- In the profile/settings, the user connects **ChatGPT (OpenAI)** or **Claude (Anthropic)**, or both. Only these two for now; the code keeps providers pluggable so more can be added later.
- Each provider shows a link to where the user can create a key, a field for the API key/token, and a **Test connection** button.
- Keys are stored **encrypted in the local MongoDB**; the encryption key lives in `.env.local`, created automatically on the first run (D36).
- ObairGo sets a **default model per task**: a cheaper model for parsing and extraction, a stronger one for writing resumes and letters. The user can override each.
- **Cost:** show an estimated cost before each generation and warn when usage nears the user's monthly limit. Never block on its own.
- Nothing AI-powered runs until at least one provider is connected, so this step is part of onboarding.

### 1.2 Upload and parse a resume
- The user uploads **one master resume** (PDF or DOCX).
- ObairGo extracts the text. Scanned, image-only PDFs are not read: the app asks for a DOCX or a text PDF instead (no OCR).
- The resume file and the parsed data are saved in the local MongoDB.

### 1.3 AI parsing
- The **whole resume text** goes to the connected AI with a purpose-built prompt that returns the structured profile in a strict JSON shape: contact details, headline, summary, skills, work experience, education, projects, certifications, languages, links. (Decided 2026-12-04; replaces "local parser first, AI fills the gaps".)
- Each field in the profile form shows where its value came from: **from resume**, **AI-inferred**, or **empty / needs you**.
- The user reviews, edits and saves the profile.

---

## Phase 2 — Job match and tailored applications

### 2.1 Add a job by link
- The user pastes a job-post link.
- Fetch order: **directly** → if the site blocks it, **through Apify** → if that fails, ask the user to **paste the job description**.
- ObairGo extracts: title, company, location, description, requirements, and a recruiter **email** if the post contains one.

### 2.2 ATS keyword analysis
- AI extracts ATS keywords from the job post and ranks them by importance.
- ObairGo compares the keywords with the user's profile and shows:
  - an overall **match %** between the candidate and the job,
  - matched keywords,
  - **missing keywords, ranked** by importance,
  - a **target match %** to aim for: **85% by default**, editable per job.
- **Match % is a formula, not an AI guess.** Each keyword gets an importance (High / Medium / Low, weighted e.g. 3 / 2 / 1). Match % = weight of matched keywords ÷ total weight. The result is repeatable and the UI explains it.

### 2.3 Generate the application
- **Generate ATS resume**: builds a new ATS-friendly resume for this job that works in the relevant missing keywords (only where the user's real experience supports them). One simple single-column ATS template, exported as **DOCX and PDF**.
- **Generate cover letter** and a short **email draft** to the recruiter (the original note's "JD coding"; confirmed 2026-12-03).
- Shows the recruiter email when one was found. The email draft opens in the user's own mail app; ObairGo never sends email itself.

### 2.3a Application stages
- Each job has a manual stage: **Saved → Applied → Interview → Offer → Rejected**.
- "Responses" on the Dashboard counts jobs that reached Interview, Offer or Rejected.

### 2.4 Application package
- Everything for one job (job details, match report, tailored resume, cover letter, email, apply link) is grouped into one **application folder**.
- The user can browse their application folders one by one.

### 2.5 Job search via Apify
- The user searches jobs (keywords, location) through Apify job-board scrapers, called with the user's **Apify API token** from the Next.js server. An Apify MCP option can come later.
- Location defaults to **the candidate's own city** from their profile (in India), editable per search.
- **25 results** per search.
- Boards: **LinkedIn, Indeed, Naukri, Google Jobs, Apna**, plus other strong but less-known job sites. Claude researches which Apify actors exist and work; the owner picks from that list.
- Any result can be sent straight into the 2.1 → 2.4 flow.

---

## General

- **Single-user, local app.** Runs on the user's own machine. No sign-up or login.
- **App navigation:** light left sidebar with Dashboard, Jobs, Applications and Connectors. Profile opens from an avatar. Jobs keeps its own per-job history panel inside the workspace. The public website uses separate top navigation.
- **Themes:** Light (default, pure white), Dark, System, plus accent colors.
- **Home page:** a public website (what ObairGo is, how to install) and a short welcome screen inside the app.

---

## Design refinements (2026-12-03)

The owner requested a complete Figma design and useful enhancements before development. The current draft includes:

- Expanded left sidebar, compact rail and mobile navigation drawer.
- Duplicate job URL warnings and a manual-entry fallback when a post cannot be fetched.
- Separate profile-match and tailored-document scores, with an explanation and no guarantee of hiring outcomes.
- Editable document drafts, saved versions, export selection and version-history references.
- Explicit confirmation before removing jobs/files or disconnecting providers.
- Recoverable empty, loading, offline, key, database, search, upload and generation states; preserve prior saved versions on failure.
- Separate attachment download and manual attachment in the user's mail client; no automatic sending.
- Visible source labels and review before saving AI suggestions.

These are design requirements and proposed behaviors, not implemented functionality. Owner design review is still pending. Exact scoring rules and integration details will be validated during implementation.

## Technical direction (confirmed 2026-12-03)

| Area | Direction |
| --- | --- |
| App | JavaScript, **Next.js** (one full-stack app) |
| Database | MongoDB, installed and running locally (no Docker or cloud setup in the docs) |
| AI | User-supplied OpenAI and Anthropic API keys |
| Job search | Apify, via its API token (MCP later) |
| License | Apache-2.0 |
| Design | Figma, designed before any code |

## UI decisions (2026-12-04)
- App page titles are **28 px**; the public Home hero keeps its display size.
- **Inter** is the only font, in code and in Figma.
- A new workspace starts **empty** (no sample data) and opens onboarding.
- The GitHub repo goes public only when the whole project is complete.

## Open questions
- Which extra job sites to add, once Claude brings the list of working Apify actors.
