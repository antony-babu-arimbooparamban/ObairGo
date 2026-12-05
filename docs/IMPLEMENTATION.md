# Implementation

Updated 2026-12-05. The complete frontend page set is coded from the Figma references, the local backend (MongoDB, API routes, encrypted API keys, per-task models, usage and limits) is in place, resume upload and AI parsing into a structured profile work (D44–D51), every OpenAI and Anthropic text model is offered with "Automatic (cheapest)" per task (D53–D62), and Jobs work end to end: read a job link, analyze it, generate the resume, cover letter and email, and download DOCX and PDF files (D63–D73). The production build, 65 unit tests and the browser check pass. Since 2026-12-04 the workspace starts empty (D17), app page titles are 28 px (D15) and all original Figma assets are present.

## Pages and working local behavior

| Route | Behavior |
| --- | --- |
| `/` | Public Home: what ObairGo is (an AI job portal for job seekers, GPT or Claude), how it works, features, the two ways to connect the AI (MCP connector in Claude Desktop or an API key), questions, open source and footer (D83) |
| `/dashboard` | Shared navigation, derived workspace counts, pipeline links, paste a job link (read straight away) or enter a job by hand; an eight-week chart of jobs marked Applied and jobs that got a response, built from each job's stage history; empty states when there is no data |
| `/jobs` | Search/filter, job selection, stage tracking, description, related files and activity; removal cascades documents. **Add job:** paste a link (read on this computer, then checked before saving; a blocked site asks for the description), or enter it by hand; "Save job only" or "Save & analyze" with the usual cost. **Match:** ring and editable target, keyword table (importance, where the profile shows each keyword, "I have this"), the formula line, experience and degree checks, the asked-once "Add to profile / This job only", a recruiter email from the post to confirm. **Files:** "Generate documents" with its cost (one request for all three), progress, the tailored resume's own match, and per-file menu: open, regenerate this one, DOCX, PDF, version history |
| `/applications` | Search, file-type/stage filters, sorting, selection and JSON bundle export |
| `/documents/[id]` | Resume/letter text editing with a preview that follows the export rules (header lines, CAPITAL headings, "•" bullets, "Title \| dates \| place" entries), the resume's live keyword match, Regenerate with tone and length (a new version), PDF/DOCX/TXT download, print, email composer with PDF/DOCX attachments to download, save/restore version history and user-initiated mail app handoff |
| `/connectors` | **Use ObairGo in Claude** (D74–D80): "Connect ObairGo to Claude" downloads `obairgo.mcpb`; the card shows Not connected / Connected / Installed, what Claude did last, Download again, How to remove it, and a link to add Apify's own connector in Claude. Then provider cards (save and test key, test again, remove key), models for each task, usage and monthly limit, HTTPS MCP definitions, database status with Test connection, and workspace backup |
| `/connections` | Redirect to `/connectors` |
| `/profile` | Structured profile: personal details, summary with "Rewrite with AI" (cost shown first, accept or keep yours), skill chips and skill groups, experience/education/project/certification entries with an inline editor, languages, links and job preferences (total experience from dates, CTC, notice period, work mode, preferred locations). Source badges per field, the source resume with Replace, a per-section compare dialog for a new resume, review confirmation and save |
| `/appearance` | Light/Dark/System, accent and reduced-motion preferences |
| `/onboarding` | Welcome, with "Skip setup for now". App pages redirect here until setup is finished or skipped |
| `/onboarding/connect` | Two tabs (D81): "MCP connectors" with the "Use ObairGo in Claude" card (without the Apify row) and "API keys" with the provider cards (keys are tested and saved encrypted). The tab already set up opens first, otherwise MCP connectors; arrow keys switch tabs; Continue works either way |
| `/onboarding/upload` | Cost note, drop or browse a PDF/DOCX (10 MB), upload and automatic reading with a 5-step progress card and a live preview; without AI the file is kept and details are entered by hand |
| `/onboarding/review` | The Profile form filled from the reading; save opens the Dashboard |

The root now serves Home instead of redirecting to Dashboard. The sidebar and mobile drawer link to implemented destinations. Documents activate Applications in the shared shell. Editing documents/profile warns about unsaved changes when leaving through links or closing the tab.

## Persistence (local MongoDB, D35)

The server connects to `mongodb://127.0.0.1:27017/obairgo`, or to `MONGODB_URI` from `.env.local` (localhost addresses only). When MongoDB is not reachable, workspace pages show a "Start MongoDB" screen with the start command for macOS, Linux and Windows and a Try again button; Home still works.

| Collection | Holds |
| --- | --- |
| `settings` | `workspace`: onboarding, preferences, MCP definitions, job and document order. `ai`: hand-picked model per task, Automatic's tested choice per task, cheaper-model notices, time of the last daily check, monthly limit. `price-list`: today's copy of the public price list |
| `profile` | The single profile (`_id: "me"`) |
| `jobs`, `documents` | One record per job and per document (with its latest 20 versions); removing a job removes its documents |
| `providers` | One record per AI provider: encrypted key, last four characters, live model list, prices you set (`customPrices`, a list because model ids contain dots), `blocked` (no credit, missing permission or rejected key) and `failed` models |
| `usage` | One record per AI call: task (`parse`, `write`, or `check` for the tiny test request), model, tokens, estimated cost, month |
| `resume` | One record `master`: file name, size, type, sha256, GridFS id, pages, words, extracted text (never sent to the browser), reading status, model and cost, the AI draft and whether it was applied or dismissed |
| `resumeFiles` (GridFS) | The resume file itself; replaced when a different file is uploaded |

`WorkspaceProvider` loads `GET /api/workspace`. Each change is compared with the last saved copy (`workspaceDiff` in `src/lib/workspace.js`), and only the difference is sent to `POST /api/workspace`, 150 ms after the last edit. Failed saves stay on the page and retry with backoff; leaving the page while a save is pending asks first, and closing it sends the pending change with a keepalive request. The server sanitizes every value again and enforces the 200-job and 200-document limits. Only the theme is cached in localStorage so the page does not flash.

**Browser migration (D37).** When the database has no workspace yet and the browser still has `obairgo.workspace.v2`, it is imported once (`POST /api/workspace/import`). The browser copy is removed only after the server confirms.

### API

| Route | Methods |
| --- | --- |
| `/api/health` | `GET` database status |
| `/api/workspace` | `GET` load (with `revision`), `POST` save changes (returns the new `revision`) |
| `/api/workspace/revision` | `GET` `{revision, changedBy, updatedAt}`: open pages poll it every 4 s to load what Claude saved |
| `/api/mcp` | `GET` whether Claude Desktop started ObairGo, is running it now, and its last tool |
| `/api/mcp/extension` | `GET` `obairgo.mcpb`, the Claude Desktop extension for this folder |
| `/api/workspace/import` | `POST` one-time browser import (409 if the database already has a workspace) |
| `/api/ai` | `GET` providers with their models and prices, each task's model (Automatic or chosen), notices; `PATCH` a task's model (`'auto'` or `{provider, model}`), a price you set (`input: null` removes it), dismissing a notice |
| `/api/ai/providers/[id]` | `POST` save and test a key (or test the saved key), `DELETE` remove the key |
| `/api/ai/usage` | `GET` this month's usage, `PUT` monthly limit |
| `/api/resume` | `GET` resume details, a draft waiting for review, and the reading and writing models with their usual cost; `POST` upload (multipart, 10 MB) |
| `/api/resume/parse` | `POST` read the resume with the reading model (409 while a reading runs; a finished draft is reused) |
| `/api/resume/draft` | `POST` `{action: "applied" \| "dismissed"}` |
| `/api/profile/summary` | `POST` rewrite the summary with the writing model from profile facts only |
| `/api/jobs` | `GET` the reading and writing models and the usual cost of reading a page, analyzing a job and writing the files (nothing is sent) |
| `/api/jobs/fetch` | `POST {url}` read a job link on this computer: the page's JobPosting data (free) or the reading model; `blocked` / `needs-paste` / `not-a-job` / `no-model` codes ask for a pasted description |
| `/api/jobs/analyze` | `POST {job}` the job's keywords, years, degree and recruiter email from the reading model (only the job post is sent) |
| `/api/jobs/generate` | `POST {job, which, tone, length}` the ATS resume, cover letter and email (or one of them) from the saved profile with the writing model |
| `/api/documents/export` | `POST {text, format: 'docx' \| 'pdf', title}` a file made on this computer |

Every route accepts only localhost `Host` headers (DNS rebinding protection), rejects requests from other origins, and requires `application/json` for writes (the upload route accepts only `multipart/form-data`), so other websites cannot call it. No CORS headers are sent.

### API keys and AI (D18–D21, D36–D41)

- **Encryption:** AES-256-GCM with a random IV and the provider id as associated data (`src/lib/server/secret.js`). The key is `OBAIRGO_SECRET_KEY`, created in `.env.local` (mode 600) on the first start by `src/instrumentation-node.js`, which `src/instrumentation.js` imports on Node.js only (Next.js also builds the instrumentation file for the Edge runtime). The browser only receives `••••` plus the last four characters.
- **Key test:** a pasted key is tested by listing the provider's models (no tokens used). It is saved only if the test works. Errors are explained: wrong key, no API credit (with a note that chat plans do not include API use), missing permission, rate limit, no connection.
- **Models (D19, D53–D62):** the lists come from the provider; every text model is offered. Hidden unless "Show all models" is ticked: fine-tuned (`ft:`), non-text (embedding, audio, image, realtime, search and similar) and dated copies of a listed model. Each task defaults to **Automatic (cheapest)** (`src/lib/server/models.js`): Reading and analysis takes the cheapest model that reads PDFs and returns JSON; Writing the cheapest that is not in the small tier (Haiku, mini, nano, GPT Luna and Terra, Lite, Flash) or an older generation. Automatic never picks a model without a price, one with a retirement date, or a preview, "latest", pro or special-purpose model (codex, cyber, healthcare, law and similar). Models are ranked by the cost of a usual request (reading 6,000 input / 2,000 output tokens, writing 4,000 / 3,000); ties go to the newer model, then Anthropic, and at the same cost the current choice stays.
- **Automatic at work (D56, D59, D60):** before a new Automatic choice is used, one tiny request checks the key, the credit and the model (`max_tokens` 8 on Anthropic, `max_output_tokens` 16 on OpenAI; recorded as task `check`). No credit, a missing permission or a rejected key blocks that provider and Automatic moves to the other; a missing model (404) moves it to the next one. A model chosen by hand is never swapped. The server checks every hour whether a day has passed (`startBackgroundRefresh`, started in `src/instrumentation-node.js`; `OBAIRGO_DAILY_CHECK=off` turns it off); then it fetches the price list and each provider's model list, clears blocked providers, and lets Automatic choose again. A move to a cheaper model leaves a notice on Connectors until dismissed. Requests use the model's own output limit when it is lower than the task's, and send effort only to models that support it (Anthropic effort, OpenAI reasoning effort).
- **Calls:** `src/lib/server/ai-providers.js` uses the official SDKs. Anthropic requests stream, send `effort` only to models that support it, and on Opus 5.5, Sonnet 5.5 and Fable use server-side fallbacks so a declined request is retried on the recommended model. OpenAI uses the Responses API.
- **Cost (D21, D40, D41, D54):** a price you set comes first, then Anthropic's prices in `src/lib/ai-catalog.js` (checked 2026-11-03), then LiteLLM's public price list (MIT licence, OpenAI and Anthropic entries only, dollars per million tokens, with cache and long-prompt rates). A copy of the list ships in `src/lib/server/model-list.js` (`node scripts/update-model-list.mjs` regenerates it); the app fetches a fresh one once a day. Nothing about you is sent when the list is fetched. `runAiTask` records every call in `usage`; `estimateTask` counts input tokens before a call. The monthly limit is optional, warns at 80% and over 100%, and never blocks.
- **Resume reading (D44–D51):** the reading model gets the PDF as a document block (Anthropic) or `input_file` (OpenAI) plus a strict JSON schema; DOCX, and models without PDF input, get the locally extracted text. If a model refuses the file or the schema with a 400 (not billed), the next attempt drops it; the last attempt always asks for JSON without the schema. When every attempt is refused, the error shows the provider's own reason, and the server log records it with the request id. Anthropic's "credit balance is too low" 400 is a billing error and is not retried. Facts are copied exactly; only headline, summary and skill groups may be AI suggestions, and skill groups use only skills from the resume. Date of birth, gender, salary and similar are left out by the prompt and dropped again by `profileFromParsed`. Scanned PDFs have no local text but are still read by the AI.
- **Summary rewrite:** uses the writing model with profile facts only (no contact details or CTC) and is never applied until the user chooses "Use this".

A new workspace is empty: no profile, jobs, documents or scores (D17). Design examples that earlier versions stored (`sample: true` jobs, documents and resume, and the unsaved fictional profile) are dropped when the workspace loads; the user's own records stay. The fictional jobs now live only in `src/lib/home-preview.js`, for the Home page illustration. Manual jobs remain unanalysed, without generated files. Every count and the chart come from the user's own records.

### Jobs (D63–D73)

- **Reading a link** (`src/lib/server/job-fetch.js`): only http/https on the usual ports; the address of every connection is checked when it is made (a `lookup` that refuses loopback, private, link-local, carrier-grade NAT, multicast and reserved ranges, IPv4 inside IPv6 included), so a public name that points to this computer is refused too; at most 3 redirects, each checked; 15 seconds; 3 MB. schema.org JobPosting data (also inside `@graph`) gives the details for free. Otherwise the page text (menus, headers, footers and forms removed, up to 40,000 characters) goes to the reading model, which copies the description word for word. LinkedIn's 999, 401/403/429/451 and sign-in pages are reported as blocked and the person pastes the description.
- **Analysis** (`src/lib/server/jobs.js`, `job-prompts.js`): the reading model gets only the job post and returns up to 25 hard skills, tools and certifications with other spellings and High/Medium/Low, the years and degree asked for, and a recruiter email. No soft skills.
- **Match** (`src/lib/job-match.js`, shared): each keyword and its other spellings are searched in the profile with word boundaries ("Java" is not "JavaScript", "C" is not "C++"; spaces and hyphens are optional; one- and two-letter terms such as "Go" must match their capitals). Match = found weight ÷ total weight, High 3 / Medium 2 / Low 1; keywords ticked with "I have this" count. Years and degree are shown beside it, not in the percent. The stored percent is updated when the analysis, a tick or the profile changes.
- **Files:** one writing request returns the resume body, cover letter and email; one file can be rewritten alone. The writer gets profile facts without contact details or CTC, the job post, the keywords and the ticked ones, tone and length (one page up to about 5 years of experience, else two). ObairGo adds the name, title and contact line, the letter's "Sincerely," and name, and the email's signature. Each result is a new version of the job's document.
- **Export** (`src/lib/server/document-export.js`): DOCX with the `docx` package (Arial) and PDF with `pdfkit` (Arimo from `@fontsource/arimo`, Latin and extended Latin parts embedded, so names such as Łukasz and ₹ print). A4, one column, name 20 pt, headings 10.5 pt bold capitals over a thin rule, body 10 pt, 18 mm margins, no tables or icons. Both read the same text rules as the editor preview (`src/lib/resume-format.js`). File names: "Riya Example – Frontend Engineer – Northwind.pdf".

### ObairGo in Claude (D74–D82)

- **Server** (`mcp/server.mjs`, `src/lib/server/mcp-server.js`): the official MCP TypeScript SDK (`@modelcontextprotocol/server`, stdio). Tools: `list_jobs`, `get_job`, `get_profile` (no email, phone or CTC), `read_job_link` (the same safe reader as the web app; the page's JobPosting data or its text), `add_job` (a saved link is not added twice), `get_analysis_brief` → `save_job_analysis` (ObairGo works out the match %), `confirm_keywords`, `get_writing_brief` → `save_documents` (new versions; ObairGo adds the header, the letter sign-off and the email signature), `set_job_stage`, `export_document` (PDF/DOCX into Downloads, never over an existing file). Read tools are marked read-only and the others as non-destructive writes, so Claude asks before changes. Prompts: "Analyze a job" and "Write my application". The rules Claude gets are the same text the API prompts use (`analysisRules`, `documentsRules` in `job-prompts.js`).
- **Saving:** every tool loads the workspace and saves through `workspaceDiff` and `applySync(..., { by: 'claude' })`, so the web app's sanitizers apply. `settings/workspace` counts saves in `revision` and records `changedBy`. Documents and versions carry `by` (`ai` or `claude`), jobs added in Claude have source `claude`; the web app shows "Written in Claude", "Written by AI" and "Added in Claude".
- **Install** (`src/lib/server/mcp-extension.js`): the download is a ZIP with `manifest.json` (MCPB manifest 0.3; command = the Node.js running ObairGo, `OBAIRGO_DIR` = this folder), `server/index.mjs` (imports `mcp/server.mjs` from that folder, so updates need no reinstall) and `icon.png`. A moved folder or a removed Node.js version needs a new download.
- **Status** (`src/lib/server/mcp-status.js`): the server records its start and client, a heartbeat every 60 s and the last tool used in `settings/_id:'mcp'`; "running" means seen in the last 150 s.
- **Resume in Claude (D82):** `read_resume` returns the uploaded resume's text with email addresses and phone numbers replaced (`hideContacts` in `src/lib/server/resume.js`: 10–15 digits, year ranges left alone) and the same reading rules as the API path (`resumeClaudeRules`). `save_resume_reading` saves the fields as the profile draft through `profileFromParsed`, with the email and phone ObairGo kept from the file, and marks the reading `by: 'claude'`. Without an API key the upload step and the Profile resume card show "Read it in Claude"; the page checks `/api/resume` every 3 s (and on focus) while waiting, then shows the draft for review.
- **Without an API key:** Analyze, Generate documents, Write all again, Rewrite this one and the editor's Regenerate become "Do this in Claude" (`src/components/claude/do-in-claude.js`). The click copies a short message naming the job and opens `claude://` (Claude Desktop opens; pre-filled chat text is not supported, so the person pastes it). Before connecting, the buttons point to Connectors.
- **A saved key that cannot run (D84):** when every saved key is blocked (no API credit, a missing permission, a rejected key), the same Claude buttons appear and say why ("Your API key can’t run right now, so Claude …"; `claudeWhy` and `keyCannotRun` in `do-in-claude.js`, from `readingReason` / `writingReason` in `GET /api/jobs` and `readingProblem` in `GET /api/resume`). A resume reading stopped by such an account error is stored as `no-ai`, not `failed`, and the upload step shows no red error. After the first no-credit error on a job, the job pages read `GET /api/jobs` again (`obairgo:ai-changed` event) and switch to Claude without a reload. On Connectors the no-credit notice adds that ObairGo works in Claude Desktop meanwhile.
- **Live update:** `WorkspaceProvider` checks the revision every 4 s while the page is visible and on focus. Changes made on the page are saved first; while the person keeps typing the reload waits. Claude's changes show an "Updated from Claude: …" toast. The editor shows a new version unless it has edits not saved yet.

Live job-board search is not implemented. MCP definitions are preferences, not verified connections.

DOCX and PDF files are made by the local server; TXT and JSON downloads are native browser exports. Mail handoff fills recipient/subject/body only; the user attaches files and chooses to send in their mail client. Exports include personal profile and application text. No email is sent by this application.

## Run and validate

Use Node.js 22 or newer (`nvm use` reads `.nvmrc`) and start MongoDB first. On an older Node the server log shows a warning at start, and text cannot be read from PDF resumes:

```sh
npm install
npm run assets:download
npm run assets:check
npm test
npm run build
npm run dev
```

Open http://127.0.0.1:3000. With MongoDB running and Chrome installed, run `npm run test:browser`. It starts its own `next dev` on port 3100 with a temporary `obairgo_e2e_*` database, a random secret key and a separate build folder (`.next-e2e`), and removes the database afterwards; set `OBAIRGO_TEST_URL` to test a server you already started. When another `next dev` already runs in this folder (for example on port 3000), set `OBAIRGO_TEST_BUILD=1`: the check then runs `next build` and `next start` in `.next-e2e-build` instead, because a second dev server reloads its pages whenever the first one writes `.next/dev/trace`. It covers the browser-data migration, page routes, the Home sections (D83), the onboarding tabs "MCP connectors" and "API keys" (D81), original asset loading, manual job/stage persistence, a job link to this computer being refused, a saved analysis checked against the profile ("I have this", "This job only", the recruiter email, the tailored match, the match after reload), a PDF download with its file name, a DOCX export, the `obairgo.mcpb` download from Connectors, "Do this in Claude" pointing to Connectors before connecting, a cover letter saved by Claude showing up on the open Jobs page with its toast and "Written in Claude", the resume preview, email edits, Connectors (limit, invalid key not saved, non-JSON writes refused), resume upload without AI (file kept, a non-resume refused, "Read it in Claude" pointing to Connectors before connecting, a saved key with no API credit (the box says why, no red error), then a reading saved by Claude showing "Claude reads your resume" after a reload), adding an experience entry and skills and saving the profile, appearance, mobile overflow and drawer dismissal; it saves screenshots under `/tmp/obairgo-ui-checks` (or `OBAIRGO_TEST_OUTPUT`). **Passed on 2026-12-05.**

Completed here: production build with all routes (API routes are dynamic) and **75 unit tests**. MCP tests play Claude with an in-memory MCP client against a temporary database and fake web pages: the tool list and its markings, the prompts, reading and adding a job link, the profile without contact details or CTC, the change counter, the analysis and confirmed keywords, the files with their header and sign-off, PDF export into a temporary Downloads folder, the stage, the status record, the resume read in Claude without email and phone (D82), the "Do this in Claude" messages, and the downloaded `obairgo.mcpb` unpacked and started the way Claude Desktop starts it. Workspace tests cover validation/URL deduplication, the empty first run, job persistence/stages, cascade removal, email version metadata, history retention, defensive hydration, the weekly chart, legacy migration, connector URL restrictions and mail encoding. Backend tests cover encryption and the secret-key file, cost estimates and limits, the change diff, the MongoDB address check, the request guard, sync and import against a temporary `obairgo_test_*` database, and connecting, choosing models, running a task and recording usage with fake providers (no real API calls). Model tests cover the price order, hidden models, what Automatic may pick, the ranking and trimming the public price list; the Automatic tests cover the test request, ties, a price you set, cheaper-model notices, moving to the other provider without credit, a hand-picked model that is not swapped, and the daily check. Resume tests cover PDF/DOCX text extraction, type and size checks, the same file not stored or read twice, reading with the PDF and falling back to text, the no-AI path, the draft being offered once, and the summary rewrite. Job tests cover the address checks (also at connection time), JobPosting reading, blocked and sign-in pages, a page read by the AI, analysis (only the job post is sent), keyword matching and spellings, the score, experience and degree checks, ticks and the asked-once choice, match refresh, generated documents and versions (contact details and CTC never sent, header added from the profile, one file rewritten alone), the editor text format, file names, and DOCX/PDF text read back in order. Profile tests cover legacy conversion, AI suggestions limited to resume skills, total experience with overlapping roles, compare (including a renamed role) and merge.

Assets: `npm run assets:check` reports all 321 original Figma SVGs and the Inter font present (downloaded 2026-12-04). Checked in the browser on 2026-12-04 at 1440 px and 375 px, Light and Dark: no broken images, no horizontal overflow, app titles 28 px.

## Figma sources and assets

File: `HJJKUUIRrCk6Wpf1u6iXbo`. Full high-fidelity child contexts were fetched when parent frames were sparse, alongside screenshots.

| View | Reference |
| --- | --- |
| Home | `14:135`, navigation/hero and sections `14:136`, `18:192`, What is ObairGo `102:6880`, `18:215`, `18:263`, Connect your AI `19:298`, Questions `103:6963`, `19:361`, `19:404` |
| Dashboard | `24:532`, Dark `46:6336`, mobile `44:5407` |
| Jobs | `25:697`, children `25:758`, `25:798`, `25:1018`, `26:896`, `26:1029`, `26:1221`, `26:1260` |
| Applications | `35:3340` |
| Connectors | `36:3555` |
| Profile | `37:3749` |
| Appearance | `38:4229` |
| Welcome / Connect / Upload | `21:328`, `21:397`, `22:473` |
| Resume / Letter / Email editors | `38:4361`, `42:4820`, `42:4935` |

`scripts/figma-assets.json` lists 321 original SVG exports. The downloader preserves SVG contents and records intrinsic geometry in `public/figma/geometry.json`; it also retrieves the Inter variable font and OFL license. Runtime references use local files exclusively. Temporary source URLs may expire; refresh them from Figma rather than substituting or redrawing assets. Home's product preview is native markup rather than a screenshot.

No remote push or deployment was performed; work is committed locally only (D34).

## Typography refinement

The owner supplied an Inter typography configuration. `src/app/typography.css` maps it to semantic roles across Home, onboarding, workspace and document pages:

| Role | Size | Weight | Line height |
| --- | --- | --- | --- |
| Page title | 64 px | 700 | 1.1 |
| Section title | 32 px | 700 | 1.2 |
| Card title | 24 px | 700 | 1.3 |
| Body | 16 px | 400 | 1.5 |
| Label | 14 px | 600 | 1.4 |
| Button | 16 px | 600 | 1.2 |
| Stat value | 28 px | 700 | 1.1 |

All font roles use `Inter, sans-serif`. Supporting text stays 14 px regular; form values use the body style. **Inside the app and setup flow (D15, 2026-12-04)** the page title is 28 px and section/card titles are 20 px, set by overriding the role variables on `.app-shell` and `.setup-page`; the Welcome headline is 40 px (36 px on mobile). The table above applies to the public Home page, whose page title reduces to 40 px on mobile. The miniature Home product illustration retains its scaled text hierarchy. The asset downloader retrieves the full Inter variable TTF and OFL license from Google Fonts' source repository. Earlier font families are unused, in code and (since 2026-12-04) in Figma.
