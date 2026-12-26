# ObairGo — Project Context (read this first)

> **What this file is.** The single, self-contained handoff for ObairGo. Anyone (a person, Claude on another account, ChatGPT, any AI assistant) should be able to read **only this file** and continue the work. It is also the project's backup.
>
> **Rule:** update this file after every meaningful change (a decision, an answer from the owner, a design or code milestone) and commit it with that change.

**Last updated:** 2026-12-07

---

## 0. Snapshot

| | |
| --- | --- |
| **Stage** | Frontend done; backend foundation done; **resume upload and AI parsing done** (2026-12-04): PDF/DOCX into GridFS, the reading model fills a structured profile, AI suggestions only for headline/summary/skill groups, per-section compare on re-upload, summary rewrite. **All OpenAI and Anthropic models with "Automatic (cheapest)" per task done** (2026-12-05, D53–D62). **Jobs done** (2026-12-05, D63–D73): read a job link (free with the page's job data, else the reading model), keyword analysis with the match worked out locally, "I have this", resume + cover letter + email written in one request, DOCX and PDF made on this computer. **MCP connector done** (2026-12-05, D74–D80): ObairGo works in Claude Desktop through a `.mcpb` extension (12 tools, 2 prompts, ObairGo's own rules); "Connect ObairGo to Claude" on Connectors; "Do this in Claude" when there is no API key; the web app shows Claude's changes by itself. Design ~96%, frontend UI ~97%, backend ~86% (not yet: Apify search for API-key users, ChatGPT); whole product roughly 80%. |
| **Working on** | D114 (2026-12-26): the ObairGo icon in the browser tab. D113 (2026-12-12): match circles coloured red/yellow/green/blue. D112 (2026-12-12): a green "New" badge on jobs until they are first opened. D111 (2026-12-12): every job page shows the job's link under the company line. D110 (2026-12-09): the Tags group card redesigned after the owner's reference (icon tile, flags, pills with count and ×, search box, globe), and clicking a tag shows its Jobs and Organisations in two tabs below the card. D109 (2026-12-09): the main sidebar shows names again with a Collapse button, a narrower Jobs list with compact rows, a 240 px Tags group list with the new-group box below it, and tidy tag rename/delete dialogs. D107–D108 (2026-12-09): a job's tags show as chips at the top right of the job, the Tags page lists groups on the left and opens one on the right, lost Country/Location tags are repaired, and codes like IN are read with the profile's country. D100–D106 (2026-12-09): job search through Claude with Apify (a form in Add job writes the message), tags (Country and Location from each job's location, plus the person's own groups, Tags page, filters on Jobs, Applications, Dashboard and in Claude), and an Organisations page that groups jobs at one company with notes, tags, rename, merge and a warning when adding a job there. D99 (2026-12-08): recruiter-ready README with screenshots, WebP images, LICENSE. D98 (2026-12-07): Home hero as a video-call frame and a new "Apply with confidence" block. D97 (2026-12-07): Home card drawings replaced with stock photos. D96 (2026-12-07): Home illustrated cards, two-column FAQ with an answer panel, hero and confidence animations, deep-green gradient reused. D95 (2026-12-07): new deep-green Home footer with a call to action, changing word and moving glow. D94 (2026-12-07): What is ObairGo as an illustrated gallery, AI cards with illustrations, scroll and hover animations on Home. D93 (2026-12-07): Apply with confidence as copy, four cards and the photo side by side. D92 (2026-12-07): the people-arc photos turn along the arc as the page scrolls. D91 (2026-12-07): Home Features restyled again after a "career path" reference: feature cards, job-board band, confidence split. D89 (2026-12-07): Connect your AI as three photo cards (Claude, GPT, MCP connectors) and How it works as hanging tags. D88 (2026-12-07): new Home hero (job-link box, photo, floating cards) and a people-arc section after the owner's two reference images. D87 (2026-12-07): Home and onboarding now use the Skote style too, no dark panels anywhere. D86 (2026-12-07): Claude hand-off is Copy + Close only, no browser popups, a fuller Dashboard. D85 (2026-12-07): the workspace UI now follows the Skote admin style in code (Poppins, white 4 px cards, white sidebar, green kept); Figma not changed. Before that, D84 (2026-12-05): with a key that has no API credit, every AI button now goes to Claude and says why; the owner is trying "Read it in Claude" in Claude Desktop. Round 8 (D81–D83) is built: onboarding tabs "MCP connectors" and "API keys", "Read it in Claude" for the resume, a detailed Home page. Next the owner check of the MCP connector in Claude Desktop: Connectors → "Connect ObairGo to Claude" → open `obairgo.mcpb` → Install, then "Do this in Claude" on a job. Jobs (D63–D73) also still waits for the owner's check with API credit or through Claude. |
| **Next** | Owner check in Claude Desktop → Apify for API-key users (D29–D32, Q32; chat users use Apify's own connector, D76) → ChatGPT when OpenAI opens write tools to Plus/Pro (D75) → before going public (D34). |
| **Repo** | `/Users/work/self works/ObairGo` (git, branch `main`, all work committed, not pushed anywhere; public only when the whole project is complete, D34). **Node.js 22** (`.nvmrc`; run `nvm use`). |
| **Figma** | https://www.figma.com/design/HJJKUUIRrCk6Wpf1u6iXbo (one page: "ObairGo") |

---

## 1. Product in one paragraph

ObairGo (*obair* = "work") is an **open-source, AI-driven job portal**. The user connects **their own** ChatGPT (OpenAI) or Claude (Anthropic) API key, uploads a resume once, and ObairGo turns it into a structured profile. For every job they add (by link, by search, or by hand), ObairGo extracts ATS keywords, shows a **match %** against the resume, ranks the **missing keywords**, and generates an **ATS-friendly resume** and a **cover letter** for that job. Everything about one job (match, files, recruiter email, status) lives together. Jobs can also be found through **Apify** (via MCP).

---

## 2. Requirements (from the owner)

### Phase 1 — AI profile
1. **Connect AI (mandatory, the main feature).** Fields to connect ChatGPT/OpenAI and Claude/Anthropic with an API key or token, with links to where each key is created. Nothing AI-powered runs until one is connected.
2. **Upload resume (PDF or DOCX) → parse → fill the profile fields** (contact, headline, summary, skills, experience, education, projects, certifications, languages, links). One master resume per user (D24); scanned PDFs are not read (D23).
3. **The AI parses the whole resume** with a purpose-built prompt and strict JSON output (D22, replaces "parser first, AI fills the gaps"). Each field shows where its value came from: *from resume*, *AI-inferred*, or *needs you*.

### Phase 2 — Job match and apply
1. Paste a **job link** → fetch the post → extract title, company, location, description, requirements, and the **recruiter email** if present.
2. Extract **ATS keywords**, rank them, show **match %**, **missing keywords ranked**, and a **target %**.
3. Buttons: **Generate ATS resume** for this job and generate the **"JD coding"** documents, which the owner confirmed are a **cover letter plus a short email draft** to the recruiter.
4. Show the recruiter email when one is found.
5. Keep everything per job together, browsable one by one.
6. **Job search through Apify** (API token first, MCP later, D29) on LinkedIn, Indeed, Naukri, Google Jobs, Apna, and other strong but less-known job sites (see D11, D30). Location defaults to the candidate's city (D31); 25 results per search (D32).
7. **Match % is a weighted keyword formula** (D26); target defaults to 85% (D27). Generated resumes use one single-column ATS template, exported as DOCX and PDF (D28).

### Non-functional
- **Simple stack:** plain JavaScript. **No Supabase, no Postgres.** **Local MongoDB**, with documents shaped for fast reads.
- **Framework: Next.js** (confirmed; the owner's "Nest.js" meant Next.js).
- **Single-user, local app:** runs on the user's own machine, no sign-in.
- **Open source on GitHub:** well documented, an attractive and passionate repo, **every change committed**.

Full detail: [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md).

---

## 3. How the owner wants us to work (rules)

1. **Gather information and ask first, build second.** Collect everything, ask the open questions, record answers here, then build. (Owner's feedback, 2026-12-03.)
2. **Figma first.** The owner has now explicitly asked to generate the Next.js code one module at a time from the completed design draft (2026-12-03). This authorizes implementation; continue using Figma as the visual source.
3. **Commit every change** to git with a clear message. **Do not push or create a public GitHub repo** without the owner's explicit OK.
4. **Talk to the owner in Malayalam** (they mix in English terms). Repo docs are in English.
5. **Keep this file current** (see the rule at the top).
6. Use **fictional** company names and `.example` emails in designs; never real people's data.

---

## 4. Design preferences (owner's review of v0.1, 2026-12-03)

- **Background always pure white `#FFFFFF`.** They disliked the warm off-white palette of v0.1.
- **Keep the primary green, but use gradients as much as possible** (buttons, highlights, banners, rings).
- **No dark/black surfaces** (they disliked the dark sidebar and dark hero card).
- **Navigation (latest instruction, D14):** a light **left sidebar** for **Dashboard · Jobs · Applications · Connectors**. Profile opens through the footer avatar; Appearance is also available in the footer. No separate "Add job link" nav section or "Claude connected" status widget. This supersedes the earlier app top-bar decision. The public Home website keeps its own top navigation.
- **New logo** (they disliked the v0.1 "O + arrow" mark, which they called the "orbit" logo).
- **Jobs:** every job is its own **inner tab** in a history list, a **small dashboard** of searched jobs on top, a **+ button** to add a job (link, search or manual). Selecting a job shows **everything for it in one view**: job dashboard, applied status, generated resume and letter ("creatives"), job profile/JD, resume match. **Minimum clicks, minimal inner navigation.**
- **Applications:** a library of all created resumes and letters (they also appear inside each job).
- **Dashboard:** stats such as how many applied, responses, etc.
- **Connectors:** they liked it. All tokens/keys go here: AI providers (more token options), **MCP servers with an easy connect + search**, MongoDB.
- **Themes:** Light / Dark / System plus accent colors (confirmed). **Light is the default** and stays pure white; dark surfaces appear only when the user picks Dark.
- **Home page:** a public landing page explaining what ObairGo does, with images.
- **Figma structure: ONE page only.** No Cover / Foundations / Phase 1 / Phase 2 pages. Sections and many layouts on that one page are fine.

---

## 5. Product decisions so far

| # | Decision | Why |
| --- | --- | --- |
| D1 | **API keys, not account login**, for ChatGPT/Claude | Chat accounts can't be connected to other apps; API keys can. Link to the key page for each provider. |
| D2 | **Honest tailoring:** missing keywords have a **"Have it"** checkbox; only ticked keywords go into the tailored resume | The AI must never invent experience. |
| D3 | **No auto-sending email.** ObairGo opens the user's own mail app with recruiter email, subject and attachments filled | Safer; user stays in control. |
| D4 | **Local first:** keys stored encrypted in local MongoDB; **one document per job/application** (job, match, resume, letter together) so one read loads a whole job; exportable to `~/ObairGo/applications/<job>/` | Fast reads, easy backup. |
| D5 | **Color meaning:** green = brand / matched / success; violet = anything AI-generated; blue = came from the resume; amber = needs the user; red = missing | Users can see at a glance where data came from. |
| D6 | **"JD coding" = cover letter + recruiter email draft.** Each job gets three generated "creatives": ATS resume, cover letter, email draft | Owner's answer, 2026-12-03. |
| D7 | **Single-user, local.** No sign-up/login screens; the avatar opens the one local profile | Owner's answer. Simplest for an open-source app. |
| D8 | **Theme: Light / Dark / System + accent colors.** Light (white) is the default | Owner's answer. Dark variable mode and a full Dark dashboard now exist; owner review is pending. |
| D9 | **Manual application stages:** Saved → Applied → Interview → Offer → Rejected. "Responses" on the Dashboard = jobs that reached Interview, Offer or Rejected | Owner's answer. Email-based tracking is not planned. |
| D10 | **Framework: Next.js** (one full-stack JavaScript app) with local MongoDB | Owner's answer. |
| D11 | **Job boards via Apify:** LinkedIn, Indeed, Naukri, Google Jobs, **Apna**, plus other strong but less-known job sites. The exact extra list depends on which Apify actors exist and work (to research before development) | Owner's answer. |
| D12 | **License: Apache-2.0** | Owner's answer. The official LICENSE text gets added before the repo goes public. |
| D13 | **Home page = both** a public website (for example on GitHub Pages: what ObairGo is, how to install) **and** a short welcome screen inside the local app that leads into onboarding | Owner's answer. |
| D14 | **App navigation moves to a light left sidebar.** Retain Dashboard, Jobs, Applications and Connectors; profile via avatar. Study existing work and continue design-first in Figma | Owner's latest instruction, 2026-12-03. Supersedes the earlier app top navigation; website navigation stays separate. |

**Round 2 answers (owner, 2026-12-04).** Asked after the frontend review; Q-numbers refer to §10.

| # | Decision | Notes |
| --- | --- | --- |
| D15 | **App page titles are 28 px**, as in Figma (Heading/H1), not the 64 px "Page title" role. | Q11 → C. Applies inside the app (Dashboard, Jobs, Applications, Connectors, Profile, Appearance, editors, onboarding). The public Home hero keeps its large display size; confirm with the owner if in doubt. |
| D16 | **Inter everywhere.** Keep Inter in code and switch the Figma text styles to Inter too. | Q12 → A. Bricolage Grotesque and Geist are retired. |
| D17 | **First run starts empty.** No sample data (Anjali Menon, Northwind…); a new workspace goes straight to onboarding. | Q13 → A. |
| D18 | **AI providers: OpenAI and Anthropic only**, built so more providers can be added later. | Q14 → A. |
| D19 | **Per-task default models**: a cheaper model for parsing and extraction, a stronger one for writing resumes and letters. The user can override them. | Q15 → A. |
| D20 | **API keys are stored encrypted in local MongoDB.** The encryption key lives in `.env`. | Q16 → A. |
| D21 | **Cost: warn, don't block.** Warn near the monthly limit and show an estimated cost before each generation. | Q17 → A. |
| D22 | **AI parses the whole resume.** The full resume text goes to the AI, which returns the structured profile. This replaces "local parser first, AI fills the gaps". Source badges still show which values came from the resume and which the AI inferred. | Q18 → A. Changes Phase 1.2–1.3 in REQUIREMENTS. |
| D23 | **Resume files: PDF and DOCX.** Scanned (image-only) PDFs are not read; the app asks for a DOCX or a text PDF instead. No OCR. | Q19 → A. |
| D24 | **One master resume** per user. | Q20 → A. |
| D25 | **Job link fallback chain:** fetch directly → if blocked, fetch through Apify → if that fails, ask the user to paste the job description. | Q21 → A. |
| D26 | **Match % is a formula, not an AI guess.** The AI extracts keywords with importance High / Medium / Low (weights to be fixed in code, e.g. 3/2/1). Match % = weight of matched keywords ÷ total weight. Repeatable, and the UI can explain it. | Q22 → A. |
| D27 | **Target match % defaults to 85%**, editable per job. | Q23 → A. |
| D28 | **Generated resume: one simple single-column ATS template**, exported as DOCX and PDF. | Q24 → A. |
| D29 | **Apify through its API token directly** from the Next.js server. An MCP option can be added to Connectors later. | Q25 → A. Replaces "via Apify MCP" for the first version. |
| D30 | **Extra job sites:** Claude researches which Apify actors exist and work, then the owner picks from that list. | Q26 → A. Closes Q9 once the owner picks. |
| D31 | **Search location = the candidate's own city** (from the profile's location), in India by default, editable per search. | Q27, owner's own answer. Closes Q10. |
| D32 | **25 results per Apify search.** | Q28. |
| D33 | **MongoDB: local install only.** README gives local install steps; no Docker or Atlas instructions. | Q29 → B. |
| D34 | **Make the GitHub repo public only when the whole project is complete.** | Q30 → C. Still no push without the owner's explicit OK. |

**Round 3 answers (owner, 2026-12-04).** Asked before building the backend; Q-numbers refer to §10.

| # | Decision | Notes |
| --- | --- | --- |
| D35 | **MongoDB is required.** When it is not reachable, workspace pages show a "Start MongoDB" screen with the start command and Try again. No browser-storage fallback. | Q33 → A. The public Home page still works without it. |
| D36 | **The encryption key is created automatically** on the first run: `OBAIRGO_SECRET_KEY` (32 random bytes, base64) is appended to `.env.local` (git-ignored, file mode 600). Losing it means pasting API keys again. | Q34 → A. Refines D20 (`.env.local`, not `.env`). |
| D37 | **Browser data moves into MongoDB once**, automatically, the first time an empty database is opened. The browser copy is deleted only after the database confirms the import. | Q35 → A. |
| D38 | **Anthropic default models: Claude Haiku 5.5 for reading and analysis** (resume parsing, job posts, keyword matching), **Claude Opus 5.5 for writing** (resume, cover letter, email). The user can change either. | Q36 → A. The owner added: use the cheapest good model for parsing (Q39). |
| D39 | **Model lists come live from the provider** (models endpoint, when the key is tested). No model names are hard-coded for OpenAI; there is no OpenAI default, the user picks. | Q37 → A. |
| D40 | **Prices:** Anthropic prices are built in (`src/lib/ai-catalog.js`, checked 2026-11-03). OpenAI prices are typed once by the user per model; until then usage shows tokens only. | Q38 → A. |
| D41 | **Usage and limits section** on Connectors: this month's estimated spend, requests and tokens per task, and an optional monthly limit in USD (no default) with a warning at 80% and above 100%. Never blocks. It explains that free, Plus and Pro chat plans do not include API use. | Q39, owner's answer: most users are on free, Plus or Pro plans, so everyone should be able to use it and see their limit; use the cheapest good model for parsing. |
| D42 | **Uploaded resume files are stored in MongoDB (GridFS)**, so one backup covers everything. | Q40 → A. Built with resume parsing. |
| D43 | **Node.js 22 LTS or newer.** The MongoDB driver 7 and OpenAI SDK need it; Node 20 reached end of life in April 2026. | Technical; recorded in `.nvmrc` and `package.json` engines. |

**Round 4 answers (owner, 2026-12-04): resume parsing.** The owner chose A for every question except Q45 (B), and accepted the listed defaults.

| # | Decision | Notes |
| --- | --- | --- |
| D44 | **Structured profile.** Experience, education, projects and certifications are lists of entries (one card each: title, company, place, dates, bullet points). Skills and languages are chips. The Profile screen is updated in Figma first, then coded. | Q41 → A. Earlier free-text profiles are kept as text inside the new shape. |
| D45 | **What the AI may add.** Values written in the resume are "From resume". The AI may suggest a headline, a summary and skill groups, marked "AI suggestion", which the user approves. It never invents employers, job titles, dates, degrees or numbers. | Q42 → A. |
| D46 | **Parsing starts automatically after upload.** The expected cost is shown on the upload screen before the file is chosen. | Q43 → A. Applies D21 (estimate first) to parsing without an extra click. |
| D47 | **Uploading a new resume when a profile exists** shows a per-section comparison with "Keep mine" and "Use new"; the user's edits are kept by default. | Q44 → A. |
| D48 | **The PDF file itself goes to the AI**, which reads its layout (two-column resumes) and scanned pages. DOCX is turned into text on this computer first. If the chosen model cannot take files, the extracted text is sent instead. | Q45 → B. **Revises D23:** scanned PDFs are read by the AI; there is still no separate OCR engine. |
| D49 | **New profile fields:** total experience, current CTC, expected CTC and preferred locations. CTC never appears in a generated resume. Date of birth, gender, marital status and photos are not stored; the parser skips them. | Q46 → A. |
| D50 | **"Rewrite with AI" for the summary** is built in this phase, using the writing model, with the cost shown first and accept/reject. | Q47 → A. |
| D51 | **Defaults the owner accepted:** 10 MB file limit; DOCX read with `mammoth`; the same file is never paid for twice (the parse result is reused); without an AI key the file is still saved and details can be entered by hand; one master resume, so a new upload replaces the old file (D24). | Listed with the round 4 questions; no objection. |

**Owner decisions, 2026-12-05.**

| # | Decision | Notes |
| --- | --- | --- |
| D52 | **An MCP connector for users without an API key, built last.** ChatGPT Plus/Pro and Claude Free/Pro plans do not include API access (only Claude Max, Ultra and Team include monthly API credits). So ObairGo will become an MCP connector that the Claude Desktop app or the ChatGPT app can use, letting the user's chat subscription do the AI work. **Build it after every other feature.** Check each app's plan limits for custom connectors and ask the owner's questions before building. | Chosen over copy-paste mode, free API tiers or local models, and API key only. Keeps the round 3 wish (Q7) that Free, Plus and Pro users can use ObairGo. |
| D53 | **Support every OpenAI and Anthropic text model the key can use, and pick the cheapest suitable one automatically.** Details: D54–D62 (round 5). | Owner request, 2026-12-05. Built before Jobs, at the owner's choice. **Built 2026-12-05** (§10a). |

**Round 5 answers (owner, 2026-12-05): all models, cheapest automatic.** The owner chose A for every question and accepted the listed defaults.

| # | Decision | Notes |
| --- | --- | --- |
| D54 | **Prices for both providers are built in** and refreshed from a public open-source price list (LiteLLM's) when the computer is online. The user can override any price. | Q48 → A. The public list is someone else's and can be wrong; a user's price always wins. |
| D55 | **"Cheapest" depends on the task.** Reading (resume, job posts, keywords): the cheapest model that can read PDFs and return JSON. Writing (resume, cover letter, email): the cheapest model of the good-quality tier (Sonnet, GPT mid-tier and up), because ATS resume quality matters. | Q49 → A. Replaces D38's fixed Haiku / Opus defaults with automatic choice. |
| D56 | **With both providers connected, Automatic looks across both.** When one fails with no credit or a missing permission, it switches to the other provider. | Q50 → A. |
| D57 | **The list shows every text model that works with ObairGo.** Audio, image, realtime, search, embedding, old completion-only and fine-tuned models are hidden; dated snapshots fold under the main name; "Show all models" shows everything. | Q51 → A. |
| D58 | **Each task defaults to "Automatic (cheapest)".** A model the user picks by hand stays until they set the task back to Automatic. | Q52 → A. |
| D59 | **Model lists and prices are checked once a day.** When a cheaper suitable model appears, Automatic switches to it and shows a short notice. | Q53 → A. |
| D60 | **A model is tested before Automatic uses it:** one tiny request (under $0.0001). If it fails, the next cheapest is tried. | Q54 → A. |
| D61 | **Figma first** for the Connectors "Models for each task" changes (Automatic option, price per model, notice), then code. | Q55 → A. |
| D62 | **Defaults the owner accepted:** Automatic never picks a model without a known price ("price unknown" in the list); the dropdown shows each model's price; each model's output limit comes from the API so older models do not fail. | Listed with the round 5 questions. |

**Round 6 answers (owner, 2026-12-05): Jobs (link, match, generation, export).** The owner answered "all a" and accepted the listed defaults. Details for D25–D28.

| # | Decision | Notes |
| --- | --- | --- |
| D63 | **Job link → details:** the page is fetched from this computer. Structured job data (schema.org JobPosting) is used when the page has it (free); otherwise the reading model extracts the details from the page text. The filled form is shown for review before saving. When a site blocks the fetch, the user pastes the description. The Apify step of D25 comes with the Apify work. | Q56 → A. |
| D64 | **"Save & analyze"** analyzes at once with the usual cost on the button (as D46); "Save job only" does not; saved jobs get an "Analyze" button. | Q57 → A. |
| D65 | **Matching:** the AI lists the job's keywords with importance and other spellings; ObairGo itself checks the profile for them and shows where each was found. Same result every time; re-checking after a profile edit is free. | Q58 → A. Keeps D26 repeatable and explainable. |
| D66 | **Keywords:** up to 25 (skills, tools, methods, certifications, domain words), weights High 3 / Medium 2 / Low 1. Years of experience and degree are separate checks, not in the %. Soft skills are left out. | Q59 → A. |
| D67 | **"I have this"** on a missing keyword counts for that job's match and may be used in that job's tailored resume; ObairGo then asks once whether to add it to the profile skills. | Q60 → A. |
| D68 | **"Generate documents"** makes the ATS resume, cover letter and email draft together with the writing model, total cost shown first; each can be regenerated alone; the tailored resume's match is shown beside the profile match (same formula, free). | Q61 → A. |
| D69 | **Tailored resume honesty:** only real facts from the profile, reworded and reordered for the job; a missing keyword only if the profile shows it or the user confirmed it; never new employers, titles, dates, degrees or numbers; CTC never; one page up to about 5 years of experience, two pages at most. | Q62 → A. |
| D70 | **Cover letter** 250–350 words in 3–4 paragraphs with 2–3 real achievements that fit the job; **email** 80–150 words with a subject, mentioning the attached resume and letter; English; tone "Clear and professional" by default, changeable in the editor's Writing preferences. | Q63 → A. |
| D71 | **Editing:** the current text editor stays. UPPERCASE lines are section headings, lines starting with "•" are bullets; export reads that. Versions as now (latest 20). | Q64 → A. |
| D72 | **Export:** DOCX and PDF made on this computer, A4, one single-column ATS template with a standard font (Arial in DOCX, a matching open font embedded in the PDF), plain headings, no tables, columns, icons or photo. File names like "Riya Example – Frontend Engineer – Northwind.pdf". The cover letter exports the same way; the email opens in the mail app and the user attaches the files. | Q65 → A. Details D28. |
| D73 | **Defaults the owner accepted:** Figma first for the new parts; a recruiter email found in a post is shown for the user to confirm; target 85% editable per job (D27); the analysis is saved with the job and re-checked for free when the profile changes; job text goes only to the user's own AI provider. | Listed with the round 6 questions. |

**Round 7 answers (owner, 2026-12-05): the MCP connector, moved up.** The owner asked to start the MCP connector (D52) now instead of last, for Claude and ChatGPT, with Apify loaded as its own connector, then answered "all a" (Q66–Q72). They also asked for a "Connect" link in ObairGo that sets it up directly (D79).

| # | Decision | Notes |
| --- | --- | --- |
| D74 | **The ObairGo MCP runs as a Claude Desktop extension on this computer** (`.mcpb`): nothing exposed to the internet, it talks to the local MongoDB directly. claude.ai web/mobile and ChatGPT cannot use it; a remote version can come later. Built now, before Apify (D52 said last). | Q66 → A. Check which Claude plans get desktop extensions before release (custom connectors are on every plan, Free: one). |
| D75 | **Claude first; ChatGPT later.** The server follows the MCP standard so ChatGPT can be added when OpenAI opens write tools to Plus/Pro (today: Business/Enterprise/Edu full, Pro read-only). ChatGPT users use an API key meanwhile. | Q67 → A. |
| D76 | **Apify through Apify's own connector** (`mcp.apify.com`, the user's own Apify account): Claude searches with it and saves the jobs the user picks into ObairGo with ObairGo's "add job" tool. No Apify code in ObairGo for this; the built-in search for API-key users (D29) stays for later. | Q68 → A. |
| D77 | **Tools for the full flow:** read the profile and jobs; read a job link (the same safe reader, the page's job data first); add a job; save the keyword analysis (ObairGo works out the match % itself, same formula); save the resume, letter and email as new versions; change a job's stage; make the DOCX/PDF into Downloads. Tools that change data are marked so Claude asks first; the profile is only read. | Q69 → A. |
| D78 | **Same rules as with an API key:** ObairGo hands Claude its rules with each step (MCP prompts "Analyze this job" and "Write my application"): D66 keywords, D69 honesty, D70 lengths and tone, D71 format. Files saved this way are marked "Written in Claude". | Q70 → A. |
| D79 | **"Connect ObairGo to Claude" button on Connectors:** it downloads `obairgo.mcpb` made for this computer; opening it (double-click or drag into Claude Desktop) shows Claude's own install window with ObairGo's tools; one click on Install. The card then shows "Connected" once Claude starts ObairGo, and when Claude last used it, plus a link to add Apify's connector. The extension runs ObairGo's code from the project folder, so ObairGo updates reach Claude without reinstalling (only a moved folder needs a new install). ObairGo does not edit Claude's settings files itself. | Q71 → A, plus the owner's "Connect" link wish. |
| D80 | **Without an API key the web app keeps working** (dashboard, jobs, match %, editor, DOCX/PDF; Claude and the web app share the same local data). The AI buttons (Analyze, Generate documents) become **"Do this in Claude"**: ObairGo copies a short ready message for that job and opens Claude; when Claude finishes, the result shows in the dashboard by itself. ObairGo never uses a chat subscription from its own buttons (no API, MCP only lets Claude call ObairGo, a chat login in another app breaks the terms). | Q72 → A. |

**Round 8 answers (owner, 2026-12-05): onboarding without an API key, and a fuller Home.** Trying ObairGo as a new user, the owner found no way to connect Claude in onboarding. They asked for two tabs in "Connect your AI", "MCP connectors" and "API keys", either of which leads on, and for a Home page that explains the product in detail. They answered "all a" (Q73–Q74).

| # | Decision | Notes |
| --- | --- | --- |
| D81 | **Onboarding step 1 "Connect your AI" has two tabs: "MCP connectors" and "API keys"** (the owner's names). "MCP connectors" holds the "Use ObairGo in Claude" card (the same Connect button, steps and status as Connectors); "API keys" holds the OpenAI and Anthropic cards. Continue works after either one, or neither. The tab already set up opens first; otherwise "MCP connectors". The welcome card says "Claude Desktop or an API key". | Q73 → A, with the owner's tabs. |
| D82 | **Resume reading in Claude:** without an API key, step 2 and the Profile resume card offer "Read it in Claude" (the D80 hand-off). Claude reads the resume text through new ObairGo tools with the same reading rules (D44–D51: copy facts exactly; no date of birth, gender or salary) and saves a draft; the fields appear for review as with an API key, marked "From resume". ObairGo removes email addresses and phone numbers from the text Claude reads and fills them in itself from the file. | Q74 → A. |
| D83 | **Home explains ObairGo in detail:** an open-source AI job portal for job seekers that matches a profile against each job and writes honest application files; it uses large language models (OpenAI's GPT models or Anthropic's Claude) in one of two ways: an OpenAI or Anthropic API key, or the MCP connector in Claude Desktop with no API key (ChatGPT later, D75). The two ways are compared side by side; questions a new user asks are answered (cost, data, which AI, guarantees). Statements that are out of date ("frontend preview", "paste a key" as the only way, Apify search as if built) are corrected. | The owner's request with round 8. |
| D84 | **Claude takes over when the saved API key cannot run** (owner, 2026-12-05: "connected the MCP but still cannot read the resume; make this work first"). A key whose account has no credit, lacks a permission or was rejected counts like no key: the resume box, Match, Files and the editors offer "Read it in Claude" / "Do this in Claude" and say why ("Your API key can’t run right now, so Claude …", with the provider's reason). Such a reading is stored as `no-ai`, not as a failed resume, and shows no red error. After the first no-credit error the job pages read the costs again and switch to Claude without a reload. Connectors adds that ObairGo works in Claude Desktop meanwhile. | No new screens; the dashboard redesign the owner asked for comes later (§11). |
| D85 | **Workspace UI in the Skote admin style, code only** (owner, 2026-12-07: "take the Skote template's font and styles for the whole project, white background, fix the broken and untidy places; change only the code, nothing in Figma"). Reference: the Skote admin template (themesbrand). **Poppins everywhere** (`@fontsource/poppins` 300–700, `--font-body`). Inside the workspace (`.app-shell`, file `src/components/skote-workspace.css`): 13 px body text in #495057, 16 px uppercase page titles, 15 px card titles, white 4 px cards with a #eff2f7 border and a soft shadow, 4 px buttons and inputs (#ced4da border, green focus ring), Skote soft badges, light table heads, mini-stat cards (label and value left, round icon right), Skote underline tabs on Profile. **Green brand and gradients kept**; the **sidebar stays where it is but is white** (Skote light sidebar, active item with a green bar); the dark green sidebar and the dark Connectors and Profile cards are gone; **one light-gradient banner** remains (Dashboard "Found a job? Paste the link."). **Home and onboarding only take the Poppins font**; their off-white paper became white (owner's white-background rule). Dark theme keeps working on its own tokens. Figma is not changed (Figma still shows Inter and the earlier look). | Round 9 answers (Q75–Q78). |
| D86 | **No "Open Claude" button and no browser popups; a fuller Dashboard** (owner, 2026-12-07). Every Claude hand-off (resume reading, Match, Files, the editors) now shows the message with only **Copy** and **Close**: ObairGo no longer opens a `claude://` link, which only produced the browser's own "open this app?" box; the person pastes the message into Claude Desktop. Leaving a page with unsaved edits (Profile, document editor) shows ObairGo's own "Leave without saving?" dialog instead of `window.confirm` (closing or reloading the tab can only be warned by the browser itself). **Dashboard**, all from workspace data: Pipeline donut by stage with counts and % plus Applied → Interview → Offer rates; Applications over time with a value scale, gridlines, totals, response rate and an 8 / 12 week switch; Resume match (average ring, how many jobs meet the target, jobs per match band); Skills you miss most (keywords the analyzed jobs ask for and the profile lacks, counted per job, high priority marked; before this it was always empty); Application files by kind and who wrote them; Recent activity timeline across jobs. Helpers in `src/lib/dashboard-data.js` (tested in `tests/dashboard.test.mjs`), cards in `src/components/dashboard/dashboard-widgets.js` and `dashboard.css`. | The owner's request after D85. |
| D87 | **Public pages in the Skote style too** (owner, 2026-12-07: "now change the remaining public pages"; this widens Q78). Home, Welcome, the setup steps (Connect AI, Upload resume, Review profile) and the not-found and error pages use the same Skote system as the workspace: `src/components/skote-workspace.css` now covers `.app-shell`, `.setup-page` and `.public-home` and loads from the root layout; `src/app/skote-public.css` adds the public heading scale (hero 36–52 px, sections 24–32 px, cards 16 px, body 14 px, all weight 600/400), a white sticky header like Skote's topbar, 4 px cards with a light border and soft shadow, green-gradient buttons, round icon tiles and badges. **No dark panels left:** the Home application picture, the Welcome cover, the Connect intro and the Open source panel are light green-blue gradient panels with dark text; icons drawn for the dark panels are tinted green. Mobile header fixed (smaller links, "How it works" hidden below 400 px). | The owner's request after D86. |
| D88 | **Home hero and people arc after two reference images** (owner, 2026-12-07: "change the Home page to the style of this reference; no 'Trusted by companies' section, we have no companies; put the second image's section there"). Answers: free stock photos (Unsplash), true product facts instead of user counts, and a paste-a-job-link box instead of a search bar. Hero: kicker, 60 px heading with a gradient second line, job-link box (link waits in sessionStorage `obairgo-pending-job-link`, never the URL; opens `/jobs?add=link`, which reads it into Add a job; empty box goes to onboarding), Start-your-workspace card, the photo in an arch with an AI badge, ObairGo mark, an example 78% match card and two linked facts. The old 'AI connections' strip is replaced by the people arc: 7 tilted photos on an arc, tick marks, 'About ObairGo' pill, heading, Learn more button and four facts (3 files per job, 0 API keys with Claude Desktop, 100% on your computer, Free and open source). Photos in `public/home/` with `CREDITS.md`. Code only, no Figma change. Files: `src/components/home/home-page.js`, `hero-job-link.js`, `home-hero.css`, `src/components/jobs/jobs-workspace.js`, `src/app/jobs/page.js`. |
| D89 | **Connect your AI as photo cards, How it works as hanging tags** (owner, 2026-12-07, with four reference images). Answers: the 'Empowering social media insights' style shows Claude / GPT / MCP connectors; stock photos on top of the cards; the hanging-tag picture is the 'How to use' section; the French site-builder picture is only a general reference. Connect your AI: pill, heading 'Bring the AI you already use', three tall cards with an Unsplash photo, a pill (No API key / Your API key / In Claude), title, subtitle and text; the middle card has the light green-blue gradient. How it works (`#how-it-works`): 'How to use' pill, heading 'Let us show you how ObairGo gets you job-ready', four tilted tags hanging from a dashed string (Upload your resume, Add a job, See your match, Apply with tailored files), each with a mini UI (PDF chip, link chip, 78% bar, three file chips) and a '*Ready to apply!' note; 2 columns under 1100 px, one column with a dashed line on phones. Photos `public/home/ai-*.jpg`, credits in `public/home/CREDITS.md`. Code only. |
| D90 | **Features as a row and a tile strip** (owner, 2026-12-07: "replace this" with a reference of three icon features over a strip of tiles). Centered heading; a row of three (Know your match, Honest tailoring, Three files, one click) split by thin lines; a strip of five tiles: green-gradient 'One tab per job' card with Open your library (the reference's dark card, in ObairGo green since the UI has no dark panels), a 78% ring tile over a skills-check tile, a photo (`people-5.jpg`), a '5+ job boards' stat (LinkedIn, Indeed, Naukri, Google Jobs, Apna through Apify in Claude) and a mini saved-jobs list. The reference's pricing and 'Let's talk' parts were left out (ObairGo is free and has no sales contact). The old bento (Know your match, Honest tailoring, One tab per job, Three files, Find jobs anywhere, Your keys your data, Light dark or system) is gone. |
| D91 | **Features restyled again, replacing D90** (owner, 2026-12-07: "again restyle this as reference", a career-site reference). Left heading and text beside six link cards (Know your match highlighted in the green gradient, Honest tailoring, Three files one click, One tab per job, Find jobs anywhere, PDF and DOCX); a green band naming the job boards reachable through Apify in Claude (the reference's company-logo band; plain names, no logos); a split block 'Apply with confidence, wherever the job is' with four checks, Start your workspace and a laptop photo (`public/home/features-laptop.jpg`, Unsplash O9PEo38zOss) with dotted circle and a 78% match badge. The D90 tile strip is removed. |
| D92 | **People arc turns with scrolling** (owner, 2026-12-07: "scrolling base rotate the card"). `src/components/home/arc-photos.js` (client) sets `--spin` from -1 to 1 as the arc crosses the window; each card's angle is `i × step − spin × 3 steps`, and the tick marks turn a little the other way. 15 cards (the 7 photos repeated) so the arc never shows a gap. Nothing moves with prefers-reduced-motion. |
| D93 | **Apply with confidence in the explore-card style, photo kept at the side** (owner, 2026-12-07: make this block like the career-path reference, in the same place, keep the image at the side). Three columns: heading, text and Start your workspace; a 2 × 2 grid of cards (Honest keywords highlighted in the green gradient, Cost shown first, Your data stays local, PDF and DOCX export) with icon, title and one line; the laptop photo with the 78% badge on the right. Under 1100 px the text spans the top with cards and photo side by side below; under 640 px everything stacks. |
| D94 | **Illustrations and animations on Home** (owner, 2026-12-07: replace What is ObairGo with the 'Discover the touch of Nature' style, add animations so it feels more vibrant, use downloaded illustrations, illustrations are fine for the API-key and MCP cards). What is ObairGo: centered heading with a pulsing dot pill, four staggered tiles (For job seekers, Your profile, Match check, GPT or Claude), each a soft-coloured panel with a pill, a floating unDraw illustration, title and one line; the six 'what it does' chips stay below. Connect your AI cards show unDraw illustrations (chat with AI, AI code generation, MCP server) instead of photos. `src/components/home/scroll-reveal.js` fades and lifts `.reveal` blocks (headings, tiles, AI cards, hanging tags, explore cards, arc copy) into view with a stagger, using the `translate` property so the tags keep their tilt. Illustrations in `public/home/illustrations/`, accent recoloured from #6c63ff to #16875f, credited in `public/home/CREDITS.md`; a first AI drawing was swapped because it named Gemini. Nothing animates with prefers-reduced-motion; content stays visible without JavaScript. `public/home/ai-*.jpg` are no longer used. |
| D95 | **Home footer redesigned, deep green** (owner, 2026-12-07: redesign the open-source block and footer completely like a dark 'Let's Talk' reference, with an animation). Owner chose deep ObairGo green over light, so the footer is the one dark area on the site (an exception to D87's 'no dark panels'). It replaces the Open source panel and the old footer: slanted top edge, slowly drifting green glow with a dot grid, 'Free and open source · Apache-2.0' pill, heading 'Ready for your next [interview / offer / application / career move]? Let’s get you started.' with the word sliding up every 2.4 s, Start your workspace pill button, the three setup commands with ObairGo's own Copy button (`#install`), link columns (Product, Project, Workspace) and a bottom bar with Back to top. `#open-source` and `#install` anchors kept. Files: `src/components/home/footer-parts.js` (RotatingWord, InstallCommands, BackToTop), styles in `home-hero.css`. Reduced motion: no glow drift, no word change. |
| D96 | **Home: illustrated "what it does" cards, a two-column FAQ, more motion and the deep-green gradient reused** (owner, 2026-12-07). The six chips become illustration cards like a listing-card reference: unDraw drawing on a soft gradient, a deep-green caption with two facts, and the drawing pops in and floats on scroll. "Before you start" becomes questions on the left with an arrow; clicking one shows the answer in a panel on the right with Previous, Next and Close; with nothing picked the panel shows an illustration. Under 1000 px the answer opens under its question. The hero now animates on load: copy rises in, the arch scales in, the badges bob, the match ring fills and the green words shimmer. "Apply with confidence": the photo wipes in, the badge slides in and its ring fills, the dots turn slowly and the active card has a sheen. The deep-green gradient (`--deep-gradient`) is now used on the job-board band, the active explore card, the card captions and the open question. The ring animation uses a Home-only `--ring-fill`, so the app's `--score` rings are unchanged. The reference's "Let me know" box is left out because nothing can receive it. Reduced motion turns all of this off. |
| D97 | **Home cards use stock photos instead of drawings** (owner, 2026-12-07: the drawings "don't work at all"; fill these sections with images, stock or AI-made). What is ObairGo (4 tiles), What ObairGo does (6 cards) and Connect your AI (3 cards) now show free Unsplash photos in `public/home/photos/` (the AI cards reuse ai-claude/ai-gpt/ai-connectors.jpg). The "does" cards are full-photo cards with the deep-green caption over the bottom, like the reference. Photos zoom out into place when they scroll in and zoom a little on hover. The unused unDraw files were removed; only the FAQ empty-state drawing stays. |
| D98 | **Home hero and "Apply with confidence" rebuilt after two new references** (owner, 2026-12-07). Hero, after "Learn. Grow. Achieve.": centred heading, text and job-link box, then the job seeker in a video-call frame (avatars, a "Matching" badge, the example match card and a call bar of resume/link/AI/download/email icons), with a promise card on the left and a "3 files for every job" card on the right. The reference's quote from a named person and its "50K+ learners" become an ObairGo promise and true facts, because ObairGo has no testimonials or user counts. "Apply with confidence", after "Empowering minds": photo card with "See how it works" and a "3 files" badge, copy with three true stats (4 steps, 2 formats, 100% open source), a "Works for every kind of job" row of six job types with example keywords, and an "Apply in a smarter way" checklist next to a CSS laptop showing a sample match and the three files. New photos hero-call.jpg and confidence-study.jpg (Unsplash). The old arch hero and confidence styles were removed. |
| D99 | **Recruiter-ready repository: README with screenshots, optimised images, licence file** (owner, 2026-12-08: add photos and images to the repository, optimise them and make it impressive to show recruiters). New README: banner, badges, problem and approach, feature table, screenshot gallery (8 app screens, 3 phone screens, Home sections), How it works and Architecture diagrams (Mermaid), engineering highlights, tech stack, scripts and project structure. `npm run screenshots` (scripts/capture-screenshots.mjs) builds and starts its own server on port 3300 with a throw-away `obairgo_shots_*` database filled with the fictional Home preview workspace, saves WebP screenshots and the banner in docs/screenshots (about 1 MB in all) and drops the database, so the owner's data never appears. Home images resized and saved as WebP (hero cutout keeps transparency): 5.4 MB to 0.74 MB; images the page no longer used were removed (still in git history), so public/home went from 9.6 MB to 1.1 MB. The Apache-2.0 LICENSE file the README promised is added. |

**Round 9 answers (owner, 2026-12-09, "grill me": search, tags, organisations).** Built straight in code this round, without Figma first (owner's choice).

| # | Decision | Notes |
| --- | --- | --- |
| D100 | **Job search stays in Claude with Apify's own connector (D76); ObairGo does not call Apify.** The "Search jobs" tab in Add job is a form: role or keywords, city and country (filled from the profile's location), job boards (LinkedIn, Indeed, Naukri, Google Jobs, Apna), work mode, posted within (24 hours / 7 / 30 days / any). It writes a message with Copy and Close only (D86); Claude lists up to 25 results (D32), the person picks, Claude saves picks with `add_job`. | Owner: "Only through Claude", form, all four field sets. Replaces the API-token search of D29 for now. `src/components/jobs/claude-search.js`. |
| D101 | **Country and Location are built-in tag groups, filled from the job's location** when it is saved (or the first time an older job loads): "Kochi, Kerala, India" → Location Kochi, Country India. Country comes from a fixed country list (with short forms such as UAE and safe two-letter codes; IN, CA and DE are left to the city list because they are also US states). One value per job; the person can change or remove them, and a removed tag does not come back (`placeTagged`). | Owner: "Auto from job's location". `src/lib/countries.js`, `autoTagPlace` in `src/lib/tags.js`. |
| D102 | **The person's own tags are groups with a list of values** (e.g. Priority → Urgent, Referral). A job may hold several values of one group. Typing a new name on a job adds it to that group's list. Jobs keep value ids, so a rename shows everywhere; deleting a value or group removes it from every job and organisation. Up to 20 groups, 200 values each, 30 tags per job. | Owner chose "all three" options (own list, free typing, groups); combined like this. |
| D103 | **A Tags page in the sidebar** for create, rename, recolour (7 colours) and delete, with how many jobs and organisations use each tag. Country and Location cannot be renamed or deleted; their values can be edited. **Tag filters on Jobs, Applications and the Dashboard** (Dashboard: one tag filters every card, plus a "Jobs by country" card). **Claude:** `list_tags`, `set_job_tags`, a `tags` input on `add_job`, a `tag` filter on `list_jobs`, tags in `get_job`. | Owner picked all four places. Tag groups live in the workspace settings record (`tagGroups`). |
| D104 | **Organisations page in the sidebar:** one card per company the person has saved a job at, with job count, stages, best match, tags and files; companies with 2+ jobs get a badge. Names are matched ignoring case, spaces, punctuation, a leading "The" and endings such as Pvt Ltd, Inc, LLC, GmbH ("Northwind Inc" = "northwind"). | Owner: "All companies, smart match". `src/lib/organisations.js`. |
| D105 | **An organisation's page** lists its jobs and files and holds notes (saved as you type), organisation tags (the person's own groups; they count for every job there when filtering), and rename / merge / separate. Rename changes only the shown name; jobs keep the company they were saved with. Merge moves a company's names, notes and tags into another (e.g. TCS into Tata Consultancy Services); a merged name can be separated again. A record is stored only once something is set (`organisations` in the settings record, up to 200). | Owner picked notes, tags, warning and rename/merge. |
| D106 | **Warning when adding a job at a known company:** the Add job form says "You already have 2 jobs at Northwind: …" with a link to the organisation. Claude's `add_job` returns the other jobs there, and `get_job` shows the organisation. | Owner: "Warning on add". |
| D107 | **Tags fix and layout** (owner, 2026-12-09: "country and location will automatically tagged on the job and show in the right side"; "Tags page with a side bar, click shows it on the right"). Cause found: two open pages tagged the same jobs at once, each with new random ids; jobs kept one page's ids, the tag list the other's, so 9 Irish/UK jobs showed empty tags. Fix: Country and Location values now get an id from their name (`country-ireland`), and on load `autoTagAll` drops tag ids that no longer exist (and Location values that are really a code or country, like "IN"/"IND") and tags those jobs again. **Job page:** the job's tags show as chips at the top right of the job header with "Edit tags" (jumps to the Tags card, which stays). **Tags page:** groups on the left (new-group box on top, colour dot, count, "auto" for built-in), the chosen group on the right (colour, rename, delete, its tags). A new group opens right away; Country opens first; `?group=` keeps the choice. | Owner: "Chips in job header", "Groups left, detail right", "New group opens; Country first". |
| D108 | **Location codes:** three-letter codes (IND, USA, IRL…) are countries; two-letter codes that are also US states (IN, CA, DE…) count as a country only when it is the person's own (profile location), so "IN" is India for someone in India; codes, states and "County …" are never a city; the first known city in the text wins ("IND - Telangana - Hyderabad" → Hyderabad). | Owner: "Use my profile country". |
| D109 | **Sidebars and tag dialogs** (owner, 2026-12-09: "fix this ui" on the Edit tag dialog; "adjust the side bars"). **Main sidebar:** icons with names (232 px), a **Collapse** button at the bottom turns it into icons (72 px); the choice is kept on this computer (`localStorage` `obairgo-sidebar`), and without one a screen under 1024 px starts collapsed (the old 768–1279 px rule that hid the names is gone). **Jobs list:** 300 px (270 px under 1280 px), compact rows: role up to two lines, company · place, then stage and up to two tags on one line. **Tags page:** group list 240 px, new-group box under the list. **Tag dialogs:** 460 px wide, space under the field, Delete on the left, Cancel and Save together on the right. | Owner: "Icons + text labels", "Narrower, compact rows". |
| D110 | **Tags group card redesign and tag results** (owner, 2026-12-09, with a reference image: "redesign this, and if I click a country like India show all jobs with an organisation tab and a job tab on the right side"). **Card:** accent bar in the group colour on the left, icon tile (pin for Country and Location, tag for own groups), title with a "Built in · from each job's location" badge, "N tags · N in use", colour swatches top right (the chosen one has a tick), Rename/Delete for own groups; tags as pills: the country's flag (emoji from the platform's region names, `countryFlag` in `countries.js`) or a colour dot, the name, a count, and ×; a search-style "Add a country" box with a green "+ Add" (the icon sits beside the input inside one bordered field, so it never covers the text). A faint dotted globe sits in the corner (the owner wanted it kept). The app's green brand stays (the reference's blue was not taken). **× asks first** ("Remove India? It comes off 36 jobs…"). **Clicking a pill** selects it and opens a panel **below the card**: "🇮🇳 India · Country · 3 jobs at 2 organisations", Rename, Open in Jobs (`/jobs?tag=`), Close, and two tabs: **Jobs** (job, organisation, stage, match, updated; links to the job and the organisation) and **Organisations** (cards with "2 of 2 jobs tagged India" and stages). An organisation's own tags count for its jobs. `?tag=` keeps the open tag after a refresh. Renaming moved from the old click dialog to the panel's Rename. | Owner: "Below the group card", "× deletes after confirm; keep green". |
| D111 | **Job link on the job page** (owner, 2026-12-12: "in every job page show the link of the job"). When a job has a `url`, its heading shows the link in green under the company line (without `https://` and `www.`), on one line with "…" when long, the full link on hover; it opens the post in a new tab. The "Job post" button stays. Manual jobs without a link show nothing. | Small change, built straight away. |
| D112 | **New badge on new jobs** (owner, 2026-12-12: "create a new badge for the new job"). Every job made by `addWorkspaceJob` (in the app, from Claude's `add_job`, from an Apify search) gets `isNew: true`; jobs saved before D112 load as not new. A green-gradient "New" pill (`NewBadge` in `ui/icon.js`) shows in the Jobs list row (before the stage), beside the job title on the job page, in the Dashboard's Recent jobs Stage column and on Applications file cards. **Opening the job** (a click in the list or a `?job=` link, e.g. from the Dashboard) sets `isNew: false` (`markJobSeen`, which leaves `updated` alone); the badge stays while that job is open and goes once another job is chosen. The first job shown by default on the Jobs page is not counted as opened. A job added in the app opens at once, so its badge lasts only while it is open. | Owner: "Until I open it"; places: Jobs list, job heading, Dashboard and Applications. |
| D113 | **Match colours** (owner, 2026-12-12, in Malayalam: red = danger, don't apply; yellow = moderate; green = OK; blue = not matched yet). `matchLevel(match)` in `job-match.js`: **red under 60%**, **yellow 60–79%**, **green 80%+**, **blue when not analyzed**. Classes `match-low/mid/high/none` set `--match-color`, `--match-soft`, `--match-text`. Used by the Jobs list score circle (border, text and soft fill), the job page's Resume match ring (blue full ring when not analyzed) and the Dashboard Recent jobs dot (replaces the old 75/70 image dots; blue dot for Not analyzed). Each has a hover label. | Owner: "Red <60, Yellow 60–79, Green 80+"; Jobs list, job ring, Dashboard dot. |
| D114 | **Browser tab icon** (owner, 2026-12-26: the ObairGo icon does not show in the browser bar). The app had no icon file, so `/favicon.ico` was a 404. Added in `src/app`, all made from `public/figma/imgMark.svg`: `icon.svg`, `favicon.ico` (16, 32 and 48 px) and `apple-icon.png` (180 px, full square because iOS rounds the corners). Next.js adds the link tags by itself. The logo inside the app was already fine and is unchanged. | Same logo mark everywhere. |

---

## 6. Information architecture (v0.2, in progress)

**Website (public, e.g. GitHub Pages)**
- **Home** — nav (How it works, Features, Connectors, Open source, GitHub, Get started) · hero with gradient glow + product-shot collage · works-with strip (OpenAI, Anthropic, Apify, MongoDB) · how it works (4 steps) · feature bento · connectors band · open-source call to action · install steps · footer.

**Onboarding** (first run of the local app; no sign-in)
0. **Welcome** — short version of the Home pitch inside the app, "Get started" button.
1. **Connect AI** — OpenAI and/or Anthropic key, model, test connection. Required.
2. **Upload resume** — PDF/DOCX, live parse progress (text → sections → fields → AI fill), then into Profile review.

**App — target navigation (D14, D103–D104)**: left sidebar with Dashboard · Jobs · Organisations · Applications · Tags · Connectors; profile via avatar and theme controls accessible through Appearance. Current v0.3 app screens use the sidebar. Earlier top-nav explorations are preserved in Archive. The Jobs history list is a separate inner panel, not the global sidebar.
- **Dashboard** — stat cards (applied, saved, resumes created, average match, responses) · gradient "add a job" banner · pipeline by stage (Saved → Applied → Interview → Offer → Rejected) · applications over time · top missing skills · recent jobs.
- **Jobs** — top: mini dashboard of searched jobs + **+ Add job**. Left: **job tabs** (history list, one per job, showing stage and match). Right: **one scrolling view** for the selected job: header + **stage selector** · match ring (current vs target) · resume match keywords with "Have it" · **creatives: ATS resume, cover letter, email draft** (generate / regenerate / download; email opens in the user's mail app) · job profile/JD with keyword highlights · recruiter email · activity.
- **+ Add job** (modal) — tabs: **Paste link** · **Search jobs** (a form that writes a message for Claude, which searches with Apify's connector, D100) · **Enter manually** (warns when the company already has jobs, D106).
- **Organisations** (D104–D105) — one card per company; a company page with its jobs, files, notes, tags, rename and merge.
- **Tags** (D101–D103) — Country and Location (from each job's location) and the person's own groups; filters on Jobs, Applications, Organisations and the Dashboard.
- **Applications** — library of every generated resume, letter and email draft (thumbnails, job, match, stage, filters).
- **Connectors** — **AI providers** (OpenAI, Anthropic; key, model, default, token usage and monthly limit, add key) · **MCP servers** (Apify MCP connected; URL/token; "try a search"; add MCP server) · **Database** (local MongoDB URI, test).
- **Profile** (from the avatar) — profile fields with source badges · resume file · **Appearance**: Light / Dark / System + accent color swatches.

---

## 7. Design system (Figma)

**Type (D85, 2026-12-07): Poppins in code** (Skote admin style, workspace scale in `src/components/skote-workspace.css`); Figma is not updated yet and still uses Inter. **Earlier (D16, 2026-12-04): Inter everywhere**, in code and in Figma. In Figma all 14 text styles and every text layer (3,309) now use Inter at the same size and weight (SemiBold → "Semi Bold"; Geist Mono roles became Inter Medium). Code follows the owner's Inter scale in `src/app/typography.css` on the Home page; inside the app and setup flow, page titles are 28 px and section/card titles 20 px (D15), matching Figma H1/H2. The table below lists the Figma sizes; the family is now Inter in every row (originally Bricolage Grotesque / Geist / Geist Mono).

| Text style | Spec |
| --- | --- |
| Display/XL | Bricolage Bold 56 |
| Display/L | Bricolage Bold 40 |
| Heading/H1 | Bricolage SemiBold 28 |
| Heading/H2 | Bricolage SemiBold 20 |
| Heading/H3 | Geist SemiBold 16 |
| Body/Large | Geist Regular 18 / 28 |
| Body/Default | Geist Regular 14 |
| Body/Strong | Geist Medium 14 |
| Body/Small | Geist Regular 13 |
| Label/Default | Geist Medium 13 |
| Label/Small | Geist Medium 12 |
| Caption | Geist Regular 12 |
| Overline | Geist Mono Medium 11, uppercase |
| Mono/Default | Geist Mono Medium 13 |

**Color variables** (collection "ObairGo Color", mode Light):

| Token | Hex | Token | Hex |
| --- | --- | --- | --- |
| bg/canvas | #FFFFFF | brand/default | #0E7C5A |
| bg/surface | #FFFFFF | brand/strong | #0A5D44 |
| bg/subtle | #F7FAF8 | brand/soft | #E5F6EE |
| bg/muted | #F3F5F7 | brand/on-dark | #3FD39A |
| bg/inverse | #101318 | ai/default | #6A4DE8 |
| bg/inverse-raised | #1D2129 | ai/soft | #ECE8FE |
| border/default | #E6E9EE | source/resume | #2563EB |
| border/strong | #D4D8DF | source/resume-soft | #E4ECFD |
| text/primary | #101318 | warning/default | #A86400 |
| text/secondary | #576070 | warning/soft | #FCEFD6 |
| text/tertiary | #8A919D | danger/default | #C93B3B |
| text/inverse | #FFFFFF | danger/soft | #FBE5E5 |
| text/inverse-muted | #A5A7AF | | |

(`bg/inverse*` are kept only for a future dark theme; the light UI does not use dark surfaces.)

**Gradient paint styles:** Gradient/Brand (#0A6247 → #13A36F, horizontal) · Gradient/Brand Soft (#E6F7EF → #E8F2FB) · Gradient/AI (#5B3FD9 → #A35BF0) · Gradient/AI Soft · Gradient/Hero (diagonal #0A6247 → #11996A → #36C6A4) · Gradient/Ring · Gradient/Glow (radial) · Gradient/Glow AI (radial).

**Size variables** (collection "ObairGo Size"): space/2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48 · radius/sm 8, md 12, lg 16, xl 24, full.

**Icons (50, 24px stroke):** home, user, briefcase, search, folder, settings, sparkles, link, upload, file, check, mail, key, arrowRight, download, plus, external, alert, x, chevronDown, loader, eye, copy, target, mapPin, shield, database, pencil, clock, globe, grid, plug, sun, moon, trendingUp, send, layers, bell, filter, chevronRight, more, calendar, code, lock, zap, star, palette, trash, server, history.

**Components:**

| Component | Variants / props | Notes |
| --- | --- | --- |
| Logo | Light, Dark | v0.2 mark: gradient squircle with a **check that turns into an arrow** ("matched, then go"); wordmark "Obair" + gradient "Go". |
| Button | Primary, Secondary, Ghost, AI · Label, Show icon, Icon | Pill. Primary = brand gradient + soft glow; AI = violet gradient (anything that uses the AI key). |
| Top Nav | — | Archived v0.2 app component; current app screens use the sidebar. |
| Left Sidebar | `34:3271` | Light surface, logo, 4 primary destinations, Appearance and avatar/profile access. Used throughout current desktop screens. |
| Nav Item | Default, Active · Label, Icon | Light pill; Active = soft brand gradient. |
| Job Tab | Default, Active · Role, Company, Initial, Status, Time, Match | One job in the Jobs history list, with a match ring. |
| Stat Card | Value, Label, Delta, Icon | Dashboard metric with trend pill. |
| Document Card | ATS resume, Cover letter · Job, Version | Thumbnail of a generated file + download/more. |
| Provider Card | Connected, Not connected · Name, Vendor, Initial, Model | AI key card with gradient tile, model, default toggle, **token usage meter**. |
| Form Field | Resume, AI, Needs you · Label, Value | Profile input with source badge. |
| Source Badge | Resume, AI, Needs you | |
| Keyword Chip | Matched, Missing, Added · Keyword | |
| Job Result Row | Role, Initial | Apify search result. |

---

## 8. Figma file — technical map (for continuing with the Figma MCP)

- **File:** `HJJKUUIRrCk6Wpf1u6iXbo` — "ObairGo — Product Design", in the owner's Drafts (team "Antony Babu's team"). Figma folders can't be created through the MCP.
- **Single page:** "ObairGo" = node `2:2`.
- **Current review board:** `51:6910` (START HERE). The file has **57 current screen/state layouts**, excluding component masters, archives and the review board: 17 core desktop + 3 dialogs + 20 feedback states + 15 mobile + 1 compact + 1 Dark.
- **Sections:** Website `14:134`; Onboarding `21:327`; App/Dashboard/Jobs/entry `24:531`; Library/Connectors `35:3339`; Profile/Appearance `37:3748`; Document studio `38:4360`; States `43:5012`; Mobile workspace `44:5406`; Mobile setup/preferences `46:6045`; Dark `46:6335`; compact sidebar `50:6511`; dialogs `50:6423`; new app patterns `51:6528`; Archive `51:6527`. All remain on the one ObairGo page.
- **Core screens:** Home `14:135`; Welcome `21:328`; Connect AI `21:397`; Upload resume `22:473`; Review profile `37:4134`; Dashboard `24:532`; Jobs `25:697`; Add job link `27:1483`, search `27:1959`, manual `41:5167`; Applications `35:3340`; Connectors `36:3555`; Profile `37:3749`; Appearance `38:4229`; ATS editor `38:4361`; cover letter `42:4820`; email draft `42:4935`.
- **Resume parsing designs (D44–D51, round 4):** cost note on Upload resume `65:6498`; AI suggestion panel `66:6500`; Role editor `66:6555`; Job preferences card `66:6579`; Compare Row component `67:6583`; Compare dialog `67:6599`. All on the one ObairGo page.
- **Models for each task (D53–D62, round 5):** wrapper `87:6630` inside Library/Connectors `35:3339`, with the card `87:6633` (Automatic option, price per model, cheaper-model notice, Chosen by you) and the states board `87:6685` (open model list with prices, provider switched, nothing can run, testing a new choice, set a price). Section `35:3339` grew by 518 px and the 7 sections below it moved down by 518 px.
- **Jobs: link, analysis and documents (D63–D73, round 6):** board `91:6648` inside App/Dashboard/Jobs `24:531`. Link column `91:6653` (reading the page; review with the source chip, footer `91:6699`, actions `93:6797`; read by AI; site blocked → paste). Analysis column `92:6674` (not analyzed with the cost, analyzing, keyword table with "In your profile" and the formula line, experience and degree checks, asked-once notice). Documents column `92:6794` (generate with the cost, writing progress, tailored match, card menu, downloaded file names). Template row `93:6725`: A4 paper `93:6728` (fictional "Riya Example") and the rules card (text `93:6792`). The base Jobs `25:697`, link dialog `27:1483` and ATS editor `38:4361` stay.
- **Round 8 (D81–D83):** Connect AI `21:397` now shows the tab "MCP connectors" (tabs `101:6933`, the onboarding Claude card `101:6949` without the Apify row); the "API keys" tab state is `101:6770` below it in Onboarding `21:327`. Upload resume "Read it in Claude" state `101:7020` (box `101:7135`, message copied `101:7147`). Welcome step 1 text `21:363`. Home `14:135` grew to 6669 px: "What is ObairGo" `102:6880`, "Connect your AI" `19:298` (two ways, cards in `103:6897`), "Questions" `103:6963`, nav items `103:6986` and `103:6987`. Website section `14:134` is now 6903 px tall and the sections below it moved down 1783 px.
- **Use ObairGo in Claude (D74–D80, round 7):** board `97:6725` "Connectors / Use ObairGo in Claude" inside Library/Connectors `35:3339` (the section is now 5408 × 2418 px). Card `97:6728`: not connected, 3 steps, "Connect ObairGo to Claude", "Get Claude Desktop", the Apify row. States column `97:6789`: Connected · Claude Desktop open (Download again, How to remove it); Installed · Claude Desktop closed; "Do this in Claude" on the match card; after the click (message copied, Open Claude, Copy again); before connecting (Go to Connectors); the markers "Written in Claude", "Added in Claude", "Written by AI" and the "Updated from Claude" toast.
- **Other views:** Dark dashboard `46:6336`; compact dashboard `50:6512`; Add MCP `50:6424`; match explanation `50:6463`; change stage `50:6482`. Detailed mobile/state IDs are in docs/DESIGN.md.
- **Website preview:** Screen slot `14:211` now contains editable Jobs sidebar clone `51:6529`, scaled to 1040 px wide. Earlier clone `26:1315` was replaced.
- **Preserved earlier explorations:** Applications `29:2457`, Connectors `31:2812`, Profile `32:3026` are in Archive. Use the v0.3 IDs above for current work.
- **Color modes:** collection "ObairGo Color" has modes **Light** and **Dark** (mode id `20:0`). `bg/inverse*` and `text/inverse*` stay the same in both modes (they are for text on gradients and the dark theme preview). Gradient paint styles are not mode-aware, so in Dark screens swap soft gradients for `brand/soft`.
- **Layout:** sections have been resized and arranged for review, preserving foundations and components at the top and placing responsive and feedback references below the desktop views.

**Component node IDs**

| Component | IDs |
| --- | --- |
| Button set `3:38` | Primary `3:10`, Secondary `3:16`, Ghost `3:22`, AI `3:28` · props `Label#3:0`, `Show icon#3:6`, `Icon#3:12` |
| Logo set `4:55` | Light `4:44`, Dark `4:51` |
| Top Nav (legacy) | `13:85` |
| App Sidebar | `34:3271`; nested `Nav/Dashboard`, `Nav/Jobs`, `Nav/Applications`, `Nav/Connectors` |
| Plain Input / MCP Row / Profile Entry | `36:3531` / `36:3535` / `37:3738` |
| Theme Choice / Feedback Panel | `38:4221` / `43:4989` |
| Mobile Metric / Mobile Provider Card | `44:5692` / `55:6523` |
| Nav Item set `3:113` | Default `3:104`, Active `3:109` · `Label#3:26`, `Icon#3:29` |
| Job Tab set `13:171` | Default `13:141`, Active `13:156` · `Role#13:0`, `Company#13:3`, `Initial#13:6`, `Time#13:12`, `Match#13:15` · nested exposed instance `Stage` (Stage Pill) |
| Stage Pill set `20:333` | Saved `20:318`, Applied `20:321`, Interview `20:324`, Offer `20:327`, Rejected `20:330` · variant prop `Stage` |
| Stat Card | `13:175` · `Value#13:18`, `Label#13:19`, `Delta#13:20`, `Icon#13:21` |
| Document Card set `13:263` | ATS resume `13:191`, Cover letter `13:227`, Email draft `20:353` · `Job#13:25`, `Version#13:31` |
| Provider Card set `4:243` | Connected `4:190`, Not connected `4:239` · `Name#4:0`, `Vendor#4:3`, `Initial#4:6`, `Model#4:9` |
| Form Field set `3:99` | Resume `3:73`, AI `3:84`, Needs you `3:95` · `Label#3:18`, `Value#3:22` |
| Source Badge set `3:61` | Resume `3:45`, AI `3:51`, Needs you `3:57` |
| Keyword Chip set `3:133` | Matched `3:118`, Missing `3:123`, Added `3:129` · `Keyword#3:32` |
| Job Result Row | `4:339` · `Role#4:15`, `Initial#4:16` |

**Icon component IDs:** home 2:202, user 2:206, briefcase 2:211, search 2:215, folder 2:218, settings 2:224, sparkles 2:228, link 2:232, upload 2:237, file 2:242, check 2:245, mail 2:249, key 2:254, arrowRight 2:258, download 2:263, plus 2:266, external 2:271, alert 2:275, x 2:278, chevronDown 2:281, loader 2:284, eye 2:288, copy 2:292, target 2:297, mapPin 2:301, shield 2:305, database 2:310, pencil 2:314, clock 2:318, globe 2:323, grid 9:149, plug 9:154, sun 9:158, moon 9:161, trendingUp 9:165, send 9:169, layers 9:174, bell 9:178, filter 9:181, chevronRight 9:184, more 9:189, calendar 9:193, code 9:197, lock 9:201, zap 9:204, star 9:207, palette 9:214, trash 9:219, server 9:224, history 9:229.

**Gradient paint style IDs:** Brand `S:5f766534740c341bc0639dac3457c337f56fc46e,` · Brand Soft `S:607234b80ac94ca3350dafd7f2add84459121564,` · AI `S:cf4e0a02e1994b937f1318493777bd9e0ed92b96,` · AI Soft `S:4659dad98e8e0e5dbed0e214a3f0dcaa2a85c1e0,` · Hero `S:25d2669c9cc195a4f33f07efa4c36f43a14abdce,` · Ring `S:33f9b3fc8ae49fcbdae54d2912276e777c1356b4,` · Glow `S:0c944f641b78d206f479be4d6aa94e4a1e9fd9fa,` · Glow AI `S:634bbf99ccdc6b4098f8bb9a846a45a119e2f08c,`

**Plugin API notes that bit us:** switch page with `await figma.setCurrentPageAsync(page)` once per call · text styles via `await node.setTextStyleIdAsync(id)`, gradients via `await node.setFillStyleIdAsync(id)` · colors are 0–1 · `resize()` resets sizing to FIXED, so set HUG/FILL after `appendChild` · `figma.setFileThumbnailNodeAsync` is not supported · a failed call rolls back everything it did · TEXT component-property defaults are shared by all variants (don't use one for text that differs per variant).

---

## 8a. Current interaction and implementation notes

- D14 is implemented in the design. Expanded sidebar: 224 px; compact rail: 80 px; mobile: navigation drawer. Desktop reference frames are 1664 px wide, compact is 1024 px, mobile is 390 px. Production content should be fluid rather than fixed at these reference widths.
- The owner authorized necessary enhancements while completing the whole design: duplicate-job warnings, editable/versioned documents, explicit deletion/disconnection confirmation, match explanations, manual fallback, connection tests and retry/empty/loading states.
- Score labels distinguish profile match from tailored document match. Samples are illustrative; the exact scoring algorithm must be specified and tested during implementation. Scores are not hiring or ATS guarantees.
- Email handoff opens recipient/subject/body in the user's mail app. **Download attachments separately and attach them manually.** Do not promise automatic mail-client attachments.
- Saving, connection tests, model selection, job analysis, generation and DOCX/PDF export are implemented (D35, D19, D53, D63–D72). Some feedback states are still **designed behaviors** only. The frames are editable; no wired click-through prototype was created.
- Sample dataset: 38 tracked = 12 Saved + 18 Applied + 3 Interview + 1 Offer + 4 Rejected; 26 applications sent and 8 responses (31%). Keep these examples consistent when expanding the designs.
- Visual/structural checks covered product font families, editable text/components/vector hierarchy, clipping, button labels, sidebar widths, theme contrast and mobile provider controls. Current audited views contain no flattened full-UI image fills.
- Nested layout overrides inside the old desktop Provider Card did not persist reliably in the Figma runtime. Use the dedicated Mobile Provider Card `55:6523` for narrow layouts.
- The earlier `.git/index.lock` problem is gone (2026-12-04); commits work again. Nothing was pushed.

---

## 9. Progress log

| Date | What happened |
| --- | --- |
| 2026-12-03 | Project started. Requirements written ([docs/REQUIREMENTS.md](docs/REQUIREMENTS.md)), README with vision and roadmap. Commit `3f5449a`. |
| 2026-12-03 | **Design v0.1:** Figma file with 4 pages, design system and 12 screens (onboarding, profile review, settings, dashboard, Apify search, add job, match report, tailored resume, cover letter, application folder, applications). Documented in [docs/DESIGN.md](docs/DESIGN.md). Commit `1d1566f`. |
| 2026-12-03 | **Owner review of v0.1:** rejected colors (warm), dark sidebar/hero, logo, and multi-page Figma; asked for the new IA in §4. |
| 2026-12-03 | **Redesign v0.2 started:** Figma merged into one page; old screens deleted; white background, cool neutrals, 8 gradient styles, 20 new icons. Components rebuilt: new logo, gradient buttons (Dark variant removed), light nav items, gradient provider tiles + token usage; new Top Nav, Job Tab, Stat Card, Document Card; old Sidebar and Application Card removed. Home page started (nav + hero + collage). |
| 2026-12-03 | Owner asked to **ask questions before building** and to keep **this file** as the portable backup. Build paused for questions. |
| 2026-12-03 | **All 8 open questions answered** → decisions D6–D13 (cover letter + email draft, single-user local, Light/Dark/System theme, manual stages, Next.js, job boards incl. Apna, Apache-2.0, Home page as both website and in-app welcome). |
| 2026-12-03 | Build resumed. **Home page finished** (nav, hero, works-with, how it works, feature bento, connectors band, open source + install, footer). **Dark mode** added to the color variables. New **Stage Pill** component (5 stages) now used inside Job Tab. **Email draft** variant added to Document Card. |
| 2026-12-03 | **Live Figma audit:** confirmed Welcome, Connect AI, Upload resume, Dashboard, Jobs and Add job Link/Search views also exist. Previous snapshot and next-step list were stale. Read all four project docs and inspected screen structure/content; visually reviewed Dashboard and Jobs. Recorded D14 (left sidebar), refreshed README and design inventory. No Figma design changes or application code in this audit. |
| 2026-12-03 | **More Figma screens built (still with the old top nav, so they need the D14 sidebar migration):** App / Applications `29:2457` (files grouped by job), App / Connectors `31:2812` (AI providers + "Which AI does what" routing, Apify MCP + try a search, add MCP server, MongoDB + backup), App / Profile `32:3026` (fields with source badges, Appearance: Light/Dark/System + accents). The Home hero slot now holds a scaled copy of Jobs (`26:1315`). The Email draft card's property links are fixed. **Historical leftovers (superseded by the v0.3 completion below):** both provider cards on Connectors show "Default" (turn Claude's off); Applications `29:2457` and Connectors `31:2812` sit over the Jobs frame on the canvas and must be moved below y≈3000; onboarding step 3 (Review profile) and a Dark-mode screen are not built yet. |

| 2026-12-03 | **Full design continuation:** completed the v0.3 sidebar shell, all remaining desktop flows, three document editors, 3 supporting dialogs, 20 feedback states, 15 mobile layouts, a compact sidebar and a Dark dashboard. Refreshed the Home preview, preserved earlier top-nav frames in Archive, added START HERE, visually reviewed compositions and updated all four docs. Owner approval is pending; no app code or wired prototype. |

| 2026-12-03 | **Implementation step 1 authorized and coded:** Next.js 16.4.6 / React 19.3.1 App Router, shared shell, Dashboard, themes, recent-job search/filter and validated browser drafts. Production build, dependency-tree check, JS/JSX parsing and five unit tests passed. A package lock was generated. Original asset/font download, localhost serving and Chrome verification remain blocked by the environment; git commit failed on index.lock permission. |
| 2026-12-04 | **Frontend review.** Build passes, 11/11 unit tests pass, all main pages checked in the browser at 1440 px and 375 px (no horizontal overflow on mobile; Dark mode not re-checked). Found: the Jobs "Resume match" ring shows a broken image (its three SVGs return 404); 255 Figma SVGs still missing, 33 console 404s; app page titles are 64 px; Figma fonts (Bricolage/Geist) differ from code (Inter). The git lock is gone: all earlier code committed as `3a51da0`. |
| 2026-12-04 | **Round 2: owner answered 20 questions** → decisions D15–D34 (28 px app titles, Inter everywhere, empty first run, OpenAI + Anthropic, per-task models, encrypted keys in MongoDB, cost warnings, AI parses the whole resume, PDF/DOCX without OCR, one master resume, link fallback chain, weighted match formula, 85% target, one ATS template as DOCX + PDF, Apify by API token, researched site list, candidate's city, 25 results, local MongoDB only, public only when complete). Owner will name the next priority. |
| 2026-12-04 | **UI fixes (owner's first priority).** App titles 28 px with 20 px section/card titles (D15). Workspace starts empty and app pages redirect to onboarding, with "Skip setup for now" (D17); stored design examples are dropped; Dashboard chart now built from real stage history; empty states for Dashboard, Jobs, Applications and Profile. All 321 Figma SVGs downloaded; the Jobs match ring is now a CSS ring that fills to the score. Figma: 14 text styles and all text layers switched to Inter (D16). 14 unit tests and the browser check pass; checked Light/Dark at 1440 and 375 px. Commits `3a51da0` (earlier code), then this change. |
| 2026-12-04 | **Round 3 + backend phase 1.** Owner chose the backend next and answered 8 questions → D35–D43. Built: MongoDB data layer (`src/lib/server/store.js`) and API routes under `src/app/api/`; AES-256-GCM key storage with an auto-created `OBAIRGO_SECRET_KEY`; key test that lists models (saved only after it works); per-task models with Haiku 5.5 / Opus 5.5 defaults; an AI task runner that records token usage and estimated cost; Connectors rebuilt with provider cards, "Models for each task" and "Usage and limits"; "Start MongoDB" screen; one-time browser migration; unsaved changes sent with keepalive when a page closes. API accepts only localhost, same-origin JSON requests. Node 22. 30 unit tests (MongoDB tests use throw-away `obairgo_test_*` databases) and the browser check (own server, throw-away `obairgo_e2e_*` database) pass; production build passes. |
| 2026-12-04 | **Round 4: resume parsing questions** answered → D44–D51 (structured profile, AI suggestions only for headline/summary/skill groups, automatic parsing with the cost shown first, per-section compare on re-upload, PDF sent to the AI, CTC and preferred-location fields, summary rewrite, accepted defaults). |
| 2026-12-04 | **Resume upload and parsing built (D44–D51).** Figma first (IDs in §8), then code. Upload goes to GridFS (`resumeFiles`), the same file is never stored or paid for twice, a new file replaces the old one. Text is extracted locally (pdfjs for PDF, mammoth for DOCX). The reading model gets the PDF itself (or the text for DOCX / models without PDF input) and answers with a strict JSON schema; facts are copied, only headline, summary and skill groups may be AI suggestions. Upload step shows the cost first and a 5-step reading card; Profile page rebuilt with entries, chips, Job preferences (CTC never in a generated resume), "Rewrite with AI" with accept/reject, and a per-section compare dialog ("Keep mine" by default). Without a key the file is kept and details are entered by hand. Build, 41 unit tests and the browser check pass; checked in the browser at 1440 px and 375 px, Light and Dark, with fictional resumes and a simulated reading (no paid API call). |
| 2026-12-05 | **Owner decisions D52–D53.** Chat plans (ChatGPT Plus/Pro, Claude Free/Pro) don't include API access, so an MCP connector for keyless users will be built last (D52). Next: support every OpenAI and Anthropic model and pick the cheapest suitable one automatically (D53); round 5 questions before building. |
| 2026-12-05 | **OpenAI key fix.** The owner's OpenAI key failed the test with 403: it was a Restricted key without permission to list models. The error now says what to set (Permissions All, or Restricted with Models: Read and Responses: Write). 42 unit tests pass. |
| 2026-12-05 | **First real resume reading failed.** The owner's PDF is valid, but the dev server ran on Node 20, where pdf.js cannot read text, and Anthropic refused the PDF + schema request with a 400 that showed no reason. Now: a 400 shows the provider's reason and is logged with the request id; PDF text errors are logged; the server warns at start on Node below 22; every schema request ends with one try without the schema. 44 unit tests pass. The Node check first caused an Edge-runtime warning on every request, so Node-only startup code moved to `src/instrumentation-node.js` (Next.js pattern). Waiting for the owner to restart on Node 22 and retry. |
| 2026-12-05 | **Reason found: no API credit.** With the reason visible, Anthropic's 400 said the credit balance is too low. Anthropic sends this as a 400, not a 402, so it was treated as a bad request and retried with other ways. It is now a billing error: no retries, and the message says to add credit in the Anthropic billing page (API billing is separate from Claude Pro). Owner to add credit and retry. |
| 2026-12-05 | **Round 5 answered (D54–D62), all A.** |
| 2026-12-05 | **All models, cheapest automatic (D53–D62) built.** Figma first (IDs in §8), then code. Every text model each key lists is offered, with its price; hidden: fine-tuned, non-text and dated copies ("Show all models" shows them). Prices: your own, then Anthropic's built-in list, then LiteLLM's public list (MIT; a copy ships in `model-list.js`, the app fetches a fresh one once a day). Each task defaults to "Automatic (cheapest)": reading = cheapest model that reads PDFs and returns JSON; writing = cheapest without the small tier (Haiku, mini, nano, GPT Luna/Terra, Lite, Flash) and older generations; never a model without a price, retiring, preview or special-purpose. A new Automatic choice is tested with a tiny request first; no credit or a missing permission moves Automatic to the other provider, a missing model to the next one; a hand-picked model is never swapped. Once a day (and on key test) lists and prices are refreshed and a move to a cheaper model leaves a notice. Output limit per model; reasoning effort only where supported. Build, 52 unit tests (with fake providers, no paid call) and the browser check pass; Connectors checked in the browser at 1440 px and 375 px with fictional records. |
| 2026-12-05 | **Round 6 answered (D63–D73), all A:** Jobs link fetch, analysis, generation and export. |
| 2026-12-05 | **Jobs built (D63–D73).** Figma first (board `91:6648`, IDs in §8), then code. **Link:** opened on this computer with SSRF protection (http/https on ports 80/443 only, every address checked at connection time so a public name pointing to this computer or the local network is refused, at most 3 checked redirects, 15 s, 3 MB); schema.org JobPosting data is read for free, other pages go to the reading model with menus removed; LinkedIn's 999, 401/403/429/451 and sign-in pages ask for a pasted description; the person checks the details before saving. **Analysis:** "Save & analyze" and "Analyze" show the usual cost; only the job post is sent; the AI returns up to 25 keywords with other spellings and High/Medium/Low, years and degree, and a recruiter email (shown for the person to confirm). **Match:** worked out in the browser (`src/lib/job-match.js`): word-boundary search of the profile (Skills, Experience · company, Projects · name, Summary, Certifications, Education), weights 3/2/1, the formula line on the page, "I have this" with the asked-once "Add to profile / This job only", editable target, re-checked for free when the profile changes. **Files:** one writing request makes the ATS resume, cover letter and email (each can be rewritten alone with tone and length); only profile facts and ticked keywords; contact details and CTC are never sent, ObairGo adds the name and contact line; the tailored resume's own match is shown. **Export:** DOCX (docx, Arial) and PDF (pdfkit, Arimo embedded, Latin and extended Latin) made locally, A4, one column, name 20 pt, headings 10.5 pt with a rule, body 10 pt, 18 mm margins; the editor preview follows the same text rules (D71). Build, 65 unit tests (fake AI and fake pages, no paid call) and the browser check pass; a real fetch of example.com worked and localtest.me (a public name for 127.0.0.1) was refused. |
| 2026-12-05 | **MCP moved up (D52).** The owner asked to start the MCP connector now, for Claude and ChatGPT, with Apify used through its own connector. Plan limits checked on the official help pages (§10, under the questions): Claude allows custom connectors on every plan (Free: one) and runs local extensions in Claude Desktop; ChatGPT allows write tools only on Business/Enterprise/Edu. Round 7 questions Q66–Q71 asked; Q72 added after the owner asked whether the web dashboard still works with the MCP (yes). |
| 2026-12-05 | **Round 7 answered (D74–D80), all A:** Claude Desktop extension on this computer, Claude first and ChatGPT later, Apify through its own connector, the full tool flow with ObairGo's rules, a "Connect ObairGo to Claude" button, and "Do this in Claude" when there is no API key. |
| 2026-12-05 | **MCP connector built (D74–D80).** Figma first (board `97:6725`, IDs in §8), then code. **Server:** `mcp/server.mjs` with the official MCP SDK (`@modelcontextprotocol/server` 2.4.0, stdio), 12 tools (list and read jobs, read the profile without contact details or CTC, read a job link with the same safe reader, add a job, analysis rules → save analysis with the match worked out by ObairGo, confirm keywords, writing rules → save the resume, letter and email as new versions with ObairGo's header and sign-off, change stage, save a PDF/DOCX in Downloads) and 2 prompts ("Analyze a job", "Write my application"). Claude gets the same rule text as the API prompts (`analysisRules`, `documentsRules`). Changes go through the web app's own diff and sanitizers, marked `by: 'claude'`. **Install:** "Connect ObairGo to Claude" downloads `obairgo.mcpb`, built for this folder and this Node.js; its launcher runs `mcp/server.mjs` from the folder, so updates need no reinstall. The card shows Not connected / Connected / Installed and what Claude did last (heartbeat every 60 s). **Without a key:** Analyze, Generate, Rewrite become "Do this in Claude": the message is copied and `claude://` opens Claude Desktop; before connecting they point to Connectors. **Live:** open pages check a change counter every 4 s and load Claude's changes, with an "Updated from Claude" toast; edits on the page are saved first and never overwritten; the editor follows a new version unless it has unsaved edits. Files and versions show "Written in Claude" / "Written by AI"; jobs "Added in Claude". A letter or email gets exactly one sign-off now, whatever the writer ended with. Build, 72 unit tests (including the downloaded extension started the way Claude Desktop starts it) and the browser check pass. |
| 2026-12-05 | **Round 8 asked (Q73–Q74).** Trying ObairGo as a new user, the owner found no way to connect Claude in onboarding: step 1 shows only API key cards. Checked: Continue works without a key, the resume uploads but is not read without one, and Connectors has the Claude card. Asked how step 1 should offer Claude (Q73) and whether Claude should read the resume (Q74). |
| 2026-12-05 | **Round 8 answered (D81–D83), all A:** two tabs in onboarding step 1 ("MCP connectors", "API keys"), resume reading in Claude without contact lines, and a Home page that explains ObairGo in detail (job seekers, job matching, GPT or Claude by API key or MCP connector). |
| 2026-12-05 | **Round 8 built (D81–D83).** Figma first (IDs in §8), then code. Onboarding step 1 has the tabs "MCP connectors" (the Claude card, compact) and "API keys" (provider cards), arrow keys, the set-up tab first, a status line, Continue either way; Welcome says "Claude Desktop (MCP connector) or an OpenAI or Anthropic API key". Two new tools, `read_resume` (text with email and phone hidden, the same reading rules) and `save_resume_reading` (draft through `profileFromParsed`, email and phone filled in by ObairGo, `by: claude`); "Read it in Claude" on the upload step and the Profile resume card, which check for Claude's draft every 3 s while waiting. Home: hero copy, "What is ObairGo", "Two ways to use AI", "Questions", corrected steps and Apify text, nav and footer; the "frontend preview" note is gone. 74 unit tests and the browser check pass. |
| 2026-12-05 | **Owner test: "connected the MCP but cannot read the resume" → D84.** The owner's Anthropic key has no API credit, so the server had blocked it; the upload step showed the red "No AI model can run right now" error first and the box said "No API key here". Now a key that cannot run counts like no key everywhere (resume, Match, Files, editors), the box and captions say why, the reading is stored as `no-ai` (no red error), the job pages refresh their costs after a no-credit error, and Connectors points to Claude Desktop. The owner also finds the dashboard UI unappealing: redesign later, after the functions work. 75 Node tests and the browser check (new no-credit upload case) pass. |
| 2026-12-07 | **Round 9 answered (Q75–Q78) and built (D85): Skote-style workspace in code only.** Studied the Skote demo (dashboard, horizontal layout, jobs list, job details, form elements; tokens read from the live page). New `src/components/skote-workspace.css` replaces the uncommitted dark-green `workspace-chrome.css`; `connectors.css` and `profile.css` rewritten (no dark hero, no off-white paper); the off-white "Quartz" Jobs block removed from `pages.css`; Connectors title and text grouped for the Skote title row. Checked in the browser at 1440 px and 375 px: Dashboard, Jobs, Connectors, Profile, Applications, a document, Appearance, the Add job dialog, Home, and the dark theme. Production build and 75 Node tests pass (Node 22). No Figma change. |
| 2026-12-07 | **D86 built.** Claude hand-off is Copy + Close only (no `claude://`, no browser popup); custom "Leave without saving?" dialog; Dashboard gets donut pipeline with conversion, a scaled weekly chart with 8/12 weeks, match bands, real skill gaps, files by kind, and a recent-activity timeline. Checked in the browser (1440 px and 375 px, the hand-off on a job, the leave dialog on a document without saving). 77 Node tests and the production build pass. |
| 2026-12-07 | **D87 built: public pages restyled.** Home, Welcome, Connect AI, Upload resume, Review profile and the not-found page checked at 1440 px and 375 px; Dashboard, Connectors and Profile checked again after the stylesheet moved to the root layout. 77 Node tests and the production build pass. |
| 2026-12-07 | **D88 built: Home hero + people arc.** Checked at 1440 px and 375 px (no sideways scroll); job-link box tested: a bad link shows an inline error, a real link opens Add a job on Paste link with the link read, closing clears it. 77 tests pass, build compiles. The old hero CSS (`.landing-hero`, `.application-preview`, `.integration-line`) is no longer used. |
| 2026-12-07 | **D89 built.** Checked at 1440 px and 375 px with no sideways scroll; 77 tests pass, build compiles. The old `.ai-ways` and `.how-steps` CSS is no longer used on Home. |
| 2026-12-07 | **Hero photo replaced** (owner: "change this photo"). `public/home/hero-person.jpg` is now a woman in a blazer smiling with a tablet on a plain studio background (Unsplash JuLSiV2_vP4). A first pick was dropped because a name badge showed above the person's head. |
| 2026-12-07 | **D90 built.** Checked at 1440, 900 and 375 px with no sideways scroll; 77 tests pass, build compiles. |
| 2026-12-07 | **D91 built.** Checked at 1440, 900 and 375 px with no sideways scroll; 77 tests pass, build compiles. |
| 2026-12-07 | **D92 built.** Scrolling 400 px turned the arc from −0.67 to +0.38 in the browser; no sideways scroll; 77 tests pass, build compiles. |
| 2026-12-07 | **D93 built.** Checked at 1440, 1000 and 375 px with no sideways scroll; 77 tests pass, build compiles. |
| 2026-12-07 | **D94 built.** Checked at 1440 and 375 px with no sideways scroll; reveal fires on scroll; 77 tests pass, build compiles. |
| 2026-12-07 | **D95 built.** Checked at 1440 and 375 px with no sideways scroll; the word changes on time and its box fits each word; 77 tests pass, build compiles. |
| 2026-12-07 | **D96 built.** Checked at 1440, 900 and 375 px with no sideways scroll; clicking a question shows its answer on the right (under it below 1000 px); 77 tests pass, build compiles. Fixed along the way: React rewrote the open row's class and dropped `is-visible`, so the reveal class now sits on an inner `.faq-item`. |
| 2026-12-07 | **D97 built.** Checked at 1440 and 375 px with no sideways scroll; all 13 photos load; 77 tests pass, build compiles. |
| 2026-12-07 | **D98 built.** Checked at 1440, 900 and 375 px with no sideways scroll and no console errors; the match card is compact on phones so it does not cover the face; 77 tests pass, build compiles. |
| 2026-12-08 | **D99 built.** All 31 Home images load; README image links checked; 77 tests pass, build compiles. |
| 2026-12-09 | **Round 9 (D100–D106) answered and built** without Figma (owner's choice): Search jobs form for Claude, tags (Country/Location from the location, own groups, Tags page, filters on Jobs/Applications/Dashboard, "Jobs by country"), Organisations page and company pages (notes, tags, rename, merge, separate), add-job warning, two new Claude tools (`list_tags`, `set_job_tags`; 14 in all). New tests in `tests/tags.test.mjs` and `tests/mcp.test.mjs`: 80 of 83 pass; the 3 resume/PDF tests that failed before this change still fail (not touched). Checked in the browser on the check database: tags fill in, a new group and tag save, merging TCS into Tata Consultancy Services groups both jobs, the warning shows for "TCS Ltd", the Dashboard filters by country, notes save, no console errors. |
| 2026-12-09 | **D107–D108 built:** job header tag chips, Tags page with groups on the left, tag repair and location codes. The owner's database had 9 jobs with lost tag ids and two code-only Locations (IN, IND); after reload all 56 jobs have valid tags. 81 of 84 tests pass (new repair test; the same 3 resume tests still fail). Checked in the browser on the check database (repair, chips, new group opens, delete returns to Country, `?group=` survives reload, no console errors). |
| 2026-12-09 | **D109 built:** sidebar names with Collapse, compact Jobs list, Tags list 240 px, tidy tag dialogs. Checked on the check database at 1280 px and 900 px (starts collapsed), collapse kept across pages, dialog layout; 81 of 84 tests pass (same 3 resume tests). |
| 2026-12-09 | **D110 built:** redesigned group card with flags and pills, × with confirmation, and the tag panel with Jobs and Organisations tabs. Checked on the check database at 1440 px: India shows 3 jobs at 2 organisations, the Organisations tab, `?tag=` after reload, the × confirmation (kept), Priority with dots and Rename/Delete; fixed a wrong flag (Germany took the retired code DD) and the search icon overlapping the text. 81 of 84 tests pass (same 3 resume tests). |
| 2026-12-09 | **D110 follow-up:** the add box rebuilt as one bordered field with the icon beside the input (the icon covered the placeholder on the owner's screen). The globe was briefly removed, then put back: the owner wants the card exactly as it was, with only the search icon fixed. Checked on the owner's dev server at 1440 px: globe shown, icon beside the text. |
| 2026-12-12 | **D111 built:** the job's link shown under the company line on each job page. Checked on the owner's dev server: a LinkedIn job shows `in.linkedin.com/jobs/view/…` in green and links to the post. |
| 2026-12-12 | **D112 built:** New badge until a job is first opened. New test in `store.test.mjs`; 82 of 85 tests pass (same 3 resume tests). Checked on the check database: badge in the list and heading after adding, gone after choosing another job; with `isNew` set as if from Claude, shown on the Dashboard, and opening it from there saves `isNew: false` while the heading keeps the badge. |
| 2026-12-12 | **Hydration warning fixed:** the owner's browser has an extension (Google Analytics Opt-out) that adds `data-google-analytics-opt-out` to `<html>` before React loads, which raised a hydration mismatch. `<html>` in `layout.js` now has `suppressHydrationWarning` (it ignores attribute differences on that one tag only; nothing in the app adds analytics). |
| 2026-12-12 | **D113 built:** match colours. New test in `job-match.test.mjs`. Checked on the owner's dev server: 14 green, 18 yellow, 31 red circles in the Jobs list; a 30% job's ring is red; Dashboard dots match. No unanalyzed jobs in the owner's data, so blue is covered by the test only. |
| 2026-12-12 | **"WorkspaceProvider is required" fixed (dev only):** right after a hot reload of a shared file (e.g. `job-match.js`), Turbopack loaded `workspace-provider.js` again and made a second Context, so `AppShell` could not find the provider during server rendering. The Context is now kept on `globalThis.__obairgoWorkspaceContext`, so reloads reuse it. Checked: the same edit to `job-match.js` no longer logs the error; Jobs, Dashboard, Applications, Tags and Organisations all load. |
| 2026-12-26 | **D114 built:** tab icon added. Checked on the owner's dev server: Home and Jobs declare the three icons and all three load (200). 86 of 86 tests pass. |

---

## 10. Questions

### Answered (2026-12-03)

| # | Question | Answer |
| --- | --- | --- |
| Q1 | What is "JD coding"? | Cover letter **+ recruiter email draft** (D6) |
| Q2 | Next.js or NestJS? | **Next.js** (D10) |
| Q3 | Single-user or multi-user? | **Single-user, local** (D7) |
| Q4 | Theme option? | **Light / Dark / System** + accents; Light default (D8) |
| Q5 | Application stages? | **Manual:** Saved → Applied → Interview → Offer → Rejected (D9) |
| Q6 | Job boards via Apify? | LinkedIn, Indeed, Naukri, Google Jobs, **Apna**, plus other strong lesser-known sites (D11) |
| Q7 | License? | **Apache-2.0** (D12) |
| Q8 | Where does the Home page live? | **Both:** public website + in-app welcome (D13) |

### Answered (2026-12-04, round 2)

Asked to the owner as questions 1–20; recorded here as Q11–Q30. Details in §5.

| # | Question | Answer |
| --- | --- | --- |
| Q11 | App heading size (titles were 64 px)? | C: 28 px as in Figma (D15) |
| Q12 | Font: Inter or Bricolage + Geist? | A: Inter, update Figma too (D16) |
| Q13 | First run: sample data or empty? | A: empty, straight to onboarding (D17) |
| Q14 | Which AI providers? | A: OpenAI + Anthropic, extensible (D18) |
| Q15 | Who picks the model? | A: per-task defaults, user can override (D19) |
| Q16 | Where to keep API keys? | A: encrypted in local MongoDB, key in `.env` (D20) |
| Q17 | AI cost control? | A: warn near limit + show estimate (D21) |
| Q18 | Resume parsing method? | A: AI parses the whole resume (D22) |
| Q19 | Resume file types? | A: PDF + DOCX, no OCR (D23) |
| Q20 | How many base resumes? | A: one master resume (D24) |
| Q21 | Job link fetch fails? | A: direct → Apify → paste (D25) |
| Q22 | Match % method? | A: weighted keyword formula (D26) |
| Q23 | Target match %? | A: 85% default, editable (D27) |
| Q24 | Generated resume format? | A: one single-column ATS template, DOCX + PDF (D28) |
| Q25 | Apify connection? | A: API token directly, MCP later (D29) |
| Q26 | Extra job sites besides Apna? (was Q9) | A: Claude researches Apify actors, owner picks (D30) |
| Q27 | Default location? (was Q10) | Owner: based on the candidate's city (D31) |
| Q28 | Results per search? | 25 (D32) |
| Q29 | MongoDB setup? | B: local install only (D33) |
| Q30 | When to make the repo public? | C: when everything is complete (D34) |

### Answered (2026-12-04, round 3)

Asked to the owner as questions 1–8 before the backend; recorded here as Q33–Q40. Q31 (next priority) was answered too: UI fixes first, then the backend.

| # | Question | Answer |
| --- | --- | --- |
| Q33 | MongoDB not running? | A: setup screen, MongoDB required (D35) |
| Q34 | Encryption key? | A: created automatically in `.env.local` (D36) |
| Q35 | Existing browser data? | A: move into MongoDB once, automatically (D37) |
| Q36 | Anthropic default models? | A: Haiku 5.5 for parsing, Opus 5.5 for writing (D38) |
| Q37 | Model list? | A: live list from the provider (D39) |
| Q38 | Prices for cost estimates? | A: Anthropic built in, OpenAI typed by the user (D40) |
| Q39 | Default monthly limit? | Owner: most users are on free/Plus/Pro plans; show each user's limit in a section; cheapest good model for parsing (D41) |
| Q40 | Where to keep resume files? | A: MongoDB GridFS (D42) |

### Answered (2026-12-04, round 4: resume parsing)

| # | Question | Answer |
| --- | --- | --- |
| Q41 | Profile shape? | A: structured entries (D44) |
| Q42 | What may the AI add? | A: suggestions for headline, summary, skill groups only (D45) |
| Q43 | When does parsing start? | A: automatically, cost shown first (D46) |
| Q44 | New resume when a profile exists? | A: per-section compare (D47) |
| Q45 | How is the resume sent? | B: the PDF file itself (D48) |
| Q46 | New fields? | A: experience years, CTC, preferred locations (D49) |
| Q47 | Summary rewrite now? | A: yes (D50) |

### Answered (2026-12-05, round 5: all models, cheapest automatic)

The owner answered "all a".

| # | Question | Answer |
| --- | --- | --- |
| Q48 | Where do prices come from? | A: built in, refreshed from a public price list, user can override (D54) |
| Q49 | What does "cheapest" mean per task? | A: reading = cheapest that reads PDFs and returns JSON; writing = cheapest good-quality model (D55) |
| Q50 | Both providers connected? | A: cheapest across both, switch provider on no credit or missing permission (D56) |
| Q51 | Which models are listed? | A: working text models, snapshots folded, "Show all models" (D57) |
| Q52 | Automatic or manual? | A: "Automatic (cheapest)" by default, manual choice kept (D58) |
| Q53 | A cheaper model appears? | A: switch automatically and show a notice (D59) |
| Q54 | Check a model before use? | A: tiny test request, next cheapest on failure (D60) |
| Q55 | Figma first? | A: yes (D61) |

### Answered (2026-12-05, round 6: Jobs)

The owner answered "all a".

| # | Question | Answer |
| --- | --- | --- |
| Q56 | Job link → details? | A: fetch here, structured data first, else the reading model; review before saving; paste when blocked; Apify later (D63) |
| Q57 | When is a job analyzed? | A: "Save & analyze" with the cost on the button; "Analyze" on saved jobs (D64) |
| Q58 | How is the match found? | A: AI lists keywords and other spellings, ObairGo checks the profile (D65) |
| Q59 | Which keywords count? | A: up to 25, weights 3/2/1, years and degree separate, no soft skills (D66) |
| Q60 | "I have this"? | A: counts for the job and its resume, then asks once to add to the profile (D67) |
| Q61 | Generating? | A: all three together, cost first, each can be regenerated, tailored match shown (D68) |
| Q62 | Resume honesty? | A: real facts only, confirmed keywords only, 1–2 pages (D69) |
| Q63 | Letter and email? | A: 250–350 / 80–150 words, English, tone in Writing preferences (D70) |
| Q64 | Editing? | A: current text editor, UPPERCASE headings, "•" bullets (D71) |
| Q65 | Export? | A: local DOCX + PDF, A4, single column, Arial / matching open font (D72) |

### Answered (2026-12-05, round 7: MCP connector)

The owner answered "all a" and asked for a "Connect" link in ObairGo.

| # | Question | Answer |
| --- | --- | --- |
| Q66 | Where the MCP runs? | A: Claude Desktop extension on this computer (D74) |
| Q67 | ChatGPT? | A: Claude first, ChatGPT when OpenAI opens write tools to Plus/Pro (D75) |
| Q68 | Apify? | A: Apify's own connector, saved into ObairGo with "add job" (D76) |
| Q69 | What Claude can do? | A: the full flow, asks before changes, profile read-only (D77) |
| Q70 | Same rules? | A: yes, through MCP prompts; "Written in Claude" (D78) |
| Q71 | Install? | A: "Connect ObairGo to Claude" button, `.mcpb`, status on the card (D79) |
| Q72 | Web app without a key? | A: everything works; AI buttons become "Do this in Claude" (D80) |

Facts checked for round 7 (official help pages, 2026-12-05): **Claude** custom connectors (remote MCP) are on Free, Pro, Max, Ultra, Team and Enterprise, Free limited to one custom connector; they connect from Anthropic's cloud, so the server needs a public HTTPS address; sign-in by OAuth, API key or none. Claude Desktop also runs MCP servers and desktop extensions (`.mcpb`) on the user's own computer; those are not available in claude.ai web or cloud sessions. **ChatGPT** custom MCP: full (with write tools) only for Business and Enterprise/Edu on the web; Pro read/fetch only; Free, Go and Plus not listed; needs a public HTTPS address or a secure tunnel; OAuth or no sign-in. **Apify** has an official MCP server at `mcp.apify.com` (OAuth) and is listed in Claude's connector directory.

### Answered (2026-12-05, round 8: onboarding without an API key)

| # | Question | Answer |
| --- | --- | --- |
| Q73 | Claude in onboarding step 1? | A, as two tabs "MCP connectors" and "API keys" (D81) |
| Q74 | Resume reading without a key? | A: "Read it in Claude", contact lines kept from Claude (D82) |
| Q75 | Primary colour with the Skote style? | Keep ObairGo green with gradients (D85) |
| Q76 | Navigation layout? | Keep the current sidebar position, restyled white in Skote fonts (D85) |
| Q77 | Dark sidebar and dark hero cards? | White everywhere, one light-gradient banner on the Dashboard (D85) |
| Q78 | Which parts get the Skote restyle? | Workspace only; Home and onboarding only get Poppins (D85) |

### Still open

| # | Question |
| --- | --- |
| Q32 | Which extra job sites to add, from the Apify actor list Claude will research (D30). |

---

## 10a. Current implementation

Next.js App Router, JavaScript and CSS cover Home, Dashboard, Jobs, Applications, Connectors, Profile, Appearance, onboarding and resume/letter/email editors. `/connections` redirects to Connectors. See [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md).

- **Data lives in local MongoDB (D35).** Database `obairgo` (or `MONGODB_URI` in `.env.local`, local hosts only). Collections: `settings` (`workspace`: onboarding, preferences, MCP definitions, job/document order; `ai`: hand-picked task models, Automatic's tested choice per task, cheaper-model notices, last daily check, monthly limit; `price-list`: today's copy of the public price list), `profile`, `jobs`, `documents`, `providers` (encrypted key, key hint, live model list, your own prices as `customPrices` [model ids contain dots], `blocked` for no credit / missing permission, `failed` models), `usage` (one record per AI call: task, model, tokens, estimated cost), `resume` (one record `master`: file details, sha256, extracted text, reading status, the AI draft and whether it was used) and the GridFS bucket `resumeFiles` (the file itself).
- **Browser ↔ server:** `WorkspaceProvider` loads `GET /api/workspace` and keeps the same `update()` API. Each change is diffed against the last saved copy (`workspaceDiff`) and sent to `POST /api/workspace`; failed saves stay on the page and retry. Only the theme is cached in localStorage (`obairgo.preferences`). Earlier browser data imports once (D37).
- **API keys (D20, D36):** AES-256-GCM with the provider id as associated data; `OBAIRGO_SECRET_KEY` is created on first start by `src/instrumentation-node.js` (loaded from `src/instrumentation.js` on Node.js only, which also warns when Node is older than 22). A pasted key is tested by listing models and saved only if it works. The browser only ever sees `••••` + last four characters.
- **AI:** `src/lib/server/ai-providers.js` has one adapter per provider (official `@anthropic-ai/sdk` and `openai` SDKs). Anthropic calls stream, send `effort` only to models that support it, and use server-side refusal fallbacks (`fallbacks: "default"`) on Opus 5.5 / Sonnet 5.5 / Fable. Both adapters accept a PDF file block and a JSON schema. `src/lib/server/ai.js` resolves each task's model, runs a task (trying file + schema, then text, then no schema, moving on only after a 400 that is not billed) and records usage; `taskPreview` gives the usual cost shown before a call (D21).
- **Models and Automatic (D53–D62):** `src/lib/server/models.js` (pure rules: price order yours > Anthropic built-in > public list, hidden models, what Automatic may pick, ranking by the cost of a usual request: reading 6,000 in / 2,000 out, writing 4,000 in / 3,000 out; ties go to the newer model, then Anthropic before OpenAI; at the same cost the current choice stays). `src/lib/server/price-list.js` fetches and trims LiteLLM's list (MIT, OpenAI and Anthropic only, per million tokens); `src/lib/server/model-list.js` is the copy that ships, regenerated with `node scripts/update-model-list.mjs`. `ai.js` tests a new Automatic choice with a tiny request (recorded in `usage` as task `check`; a 400 on the test counts as a pass), blocks a provider on billing/permission/auth errors and marks a model failed on 404, and moves Automatic on (up to 3 rounds per request). `startBackgroundRefresh` (from `instrumentation-node.js`, hourly check, first after 20 s; `OBAIRGO_DAILY_CHECK=off` turns it off) runs the daily refresh: price list, model lists, clear blocked/failed, choose again with a notice when cheaper. Connectors: model menu per task with prices, "Show all models", notices, no-credit warnings, "Use Automatic", price editor. When no model can read, the resume upload says why (no provider, no credit, nothing suitable).
- **Resume (D44–D51):** `src/lib/server/resume.js` (upload, type check by magic bytes, 10 MB, 20 pages, text extraction, reading with a one-at-a-time claim, draft settle), `resume-prompt.js` (schema and rules: copy facts exactly; no date of birth, gender, salary), `profile-ai.js` (summary rewrite from facts only, no contact details or CTC). Routes: `GET/POST /api/resume`, `POST /api/resume/parse`, `POST /api/resume/draft`, `POST /api/profile/summary`. The structured profile model (entries, chips, sources, total experience from dates, compare and merge) is in `src/lib/profile.js`, shared by browser and server. The browser never receives the extracted text.
- **API safety:** every route accepts only localhost `Host` headers, rejects other origins, and requires JSON for writes (no CORS headers). Request sizes are capped.
- Starts empty (D17); the fictional jobs live only in `src/lib/home-preview.js` for the Home illustration.
- **Jobs (D63–D73):** the browser owns jobs and saves them through `/api/workspace`; the server routes only read a link or ask the AI and return the result. `src/lib/server/job-fetch.js` (SSRF-safe GET with `node:http(s)` and a checking `lookup`, redirects checked one by one, HTML to text, JobPosting reader, salary/location/work mode, recruiter email, sign-in page check), `job-prompts.js` (page reading, keyword and document schemas and rules), `jobs.js` (`readJobLink`, `analyzeJob`, `generateDocuments`, `jobCosts`; resume facts without contact details or CTC; the header, letter sign-off and email signature are added from the profile), `document-export.js` (DOCX and PDF). Shared: `src/lib/job-match.js` (analysis cleanup, matching, score, experience and degree checks, `refreshMatches`), `src/lib/resume-format.js` (the editor text format and export file names). Workspace job fields added: `analysis`, `target`, `source`, `jobOnly`; helpers `setJobAnalysis`, `setKeywordConfirmed`, `keepKeywordForJob`, `addProfileSkill`, `setJobTarget`, `settleRecruiterEmail`, `saveGeneratedDocuments`. `WorkspaceProvider` re-checks stored match percents on load and whenever the profile changes. Browser side: `src/components/jobs/job-tasks.js` keeps AI actions running across pages and never starts the same one twice. Routes: `GET /api/jobs` (costs), `POST /api/jobs/fetch`, `/api/jobs/analyze`, `/api/jobs/generate`, `/api/documents/export`. `pdfkit` and `docx` are in `serverExternalPackages`.
- **ObairGo in Claude (D74–D82):** 14 tools, including `read_resume` and `save_resume_reading` (D82: email and phone hidden from Claude by `hideContacts`, filled in by ObairGo). `mcp/server.mjs` is the stdio entry Claude Desktop starts (reads `MONGODB_URI` from `.env.local`, logs to stderr only, exits when Claude closes stdin, records its start and a heartbeat every 60 s in `settings/_id:'mcp'`). `src/lib/server/mcp-server.js` registers the tools and prompts (`createObairgoServer`); every tool reads the workspace fresh and saves through `workspaceDiff` + `applySync(..., { by: 'claude' })`. `src/lib/server/mcp-status.js` (start, heartbeat, last tool; "running" = seen within 150 s), `src/lib/server/mcp-extension.js` (the `.mcpb` ZIP: manifest 0.3 with `process.execPath` as the command and `OBAIRGO_DIR` set to this folder, a launcher `server/index.mjs`, `icon.png` from `mcp/icon.png`), `src/lib/server/application-text.js` (profile facts, header, letter and email sign-off, shared with the API path), `src/lib/claude-connector.js` (tool list, prompt text, "Do this in Claude" messages; browser-safe). `settings/workspace` has `revision` (+1 on every save) and `changedBy` (`browser` or `claude`). Routes: `GET /api/mcp` (status), `GET /api/mcp/extension` (the download), `GET /api/workspace/revision`. Browser: `src/components/settings/claude-card.js`, `src/components/claude/do-in-claude.js`, revision polling in `WorkspaceProvider`. Documents and versions have `by` (`''`, `ai`, `claude`); jobs can have source `claude`.
- Not built yet: Apify search for API-key users, ChatGPT (D75). Scanned PDFs are read by the AI only (no local OCR).
- Checks (2026-12-05, after D84): production build, 75 Node tests and `npm run test:browser` pass (run with `OBAIRGO_TEST_BUILD=1` while the owner's own dev server runs on port 3000; a second dev server in the same folder reloads its pages in a loop). The owner's Anthropic account has no API credit, so the key is blocked; since D84 ObairGo then uses Claude Desktop ("Read it in Claude", "Do this in Claude") until credit is added. Run the dev server on Node 22: on Node 20 pdf.js fails (`Promise.withResolvers`), so a PDF has no text fallback.

## 11. Next steps

As of 2026-12-05, after D84. The owner confirms the order.

1. **Owner check in Claude Desktop:** start ObairGo as a new user: onboarding step 1, tab "MCP connectors" → "Connect ObairGo to Claude" (or Connectors), open `obairgo.mcpb` from Downloads, click Install. The card should turn "Connected". Upload the resume and click "Read it in Claude", paste the message, check the draft and save the profile. Then on a job click "Do this in Claude", paste the message into a new Claude chat, allow the tools, and watch the match and files appear in ObairGo. Report anything wrong. Also check whether your Claude plan offers desktop extensions (not stated for Free).
2. **Owner check with an API key (optional):** add API credit (Anthropic or OpenAI), upload a real resume, add a real job by its link, analyze it, generate the three files and download the PDF and DOCX.
3. **Apify for API-key users** (on hold: D100 keeps search in Claude for now): research which job-board actors work (D30), let the owner pick (Q32), then search by API token (D29) in the candidate's city (D31), 25 results (D32). The Apify token gets the same encrypted storage as AI keys. Chat users use Apify's own connector (D76).
4. **ChatGPT (D75):** when OpenAI opens write tools to Plus/Pro, or as a remote connector for Business; the server already follows the MCP standard.
5. **Dashboard redesign (owner, 2026-12-05):** the owner finds the dashboard UI not appealing enough. Ask the open questions first, then Figma, then code; only after the functions above work.
6. **Before going public (D34):** official Apache-2.0 LICENSE, README with local MongoDB install steps (D33), credit LiteLLM's MIT price list, docx (MIT), pdfkit (MIT), the Arimo font (SIL OFL 1.1, from @fontsource/arimo), the MCP TypeScript SDK (Apache-2.0), zod (MIT) and JSZip (MIT, dual-licensed with GPL-3.0). Do not push or publish without explicit instruction.

---

## 12. Repository

```
ObairGo/
├── src/app/               App Router pages, root layout and CSS
├── src/app/api/           local API: workspace (and its revision), import, health, AI providers, usage, resume, profile summary, jobs (costs, fetch, analyze, generate), document export, MCP status and extension download
├── mcp/                   server.mjs (the MCP server Claude Desktop starts) and icon.png for the extension
├── src/components/        shared shell, UI controls, page components, database setup screen
├── src/lib/               workspace and profile models, job match, resume text format, AI catalog (tasks, Anthropic prices), API client
├── src/lib/server/        server only: MongoDB, encryption, AI adapters and runner, model rules and price list, resume reading, job link reading, job AI, DOCX/PDF export, request guard, MCP tools, status and extension
├── src/instrumentation.js loads instrumentation-node.js on Node.js: Node 22 warning, OBAIRGO_SECRET_KEY on first start
├── public/                original Figma assets/fonts after download
├── scripts/               asset download/check, browser verification, update-model-list.mjs
├── tests/                 unit tests; MongoDB tests use throw-away obairgo_test_* databases
├── .nvmrc                 Node.js 22
├── .env.local             (git-ignored) OBAIRGO_SECRET_KEY, optional MONGODB_URI
├── package.json
├── package-lock.json
├── next.config.mjs
├── jsconfig.json
├── PROJECT_CONTEXT.md
├── README.md
└── docs/                  requirements, design inventory and implementation status
```

Earlier commits include a Claude co-author trailer; that history does not prescribe authorship for future changes. No remote is configured and nothing has been pushed. Do not push or publish without the owner’s explicit instruction.
