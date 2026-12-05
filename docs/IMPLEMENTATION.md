# Implementation

Updated 2026-12-05. The complete frontend page set is coded from the Figma references, the local backend (MongoDB, API routes, encrypted API keys, per-task models, usage and limits) is in place, and resume upload and AI parsing into a structured profile work (D44–D51). The production build, 42 unit tests and the browser check pass. Since 2026-12-04 the workspace starts empty (D17), app page titles are 28 px (D15) and all original Figma assets are present.

## Pages and working local behavior

| Route | Behavior |
| --- | --- |
| `/` | Public Home: product preview, feature sections, setup links and footer |
| `/dashboard` | Shared navigation, derived workspace counts, pipeline links and manual job entry; an eight-week chart of jobs marked Applied and jobs that got a response, built from each job's stage history; empty states when there is no data |
| `/jobs` | Search/filter, job selection, manual entry, stage tracking, description, related files and activity; removal cascades documents. The match ring fills to the job's score (CSS conic gradient) |
| `/applications` | Search, file-type/stage filters, sorting, selection and JSON bundle export |
| `/documents/[id]` | Resume/letter text editing, email composer, save/restore version history, TXT download, print/PDF and user-initiated mail app handoff |
| `/connectors` | Provider cards (save and test key, test again, remove key), models for each task, usage and monthly limit, HTTPS MCP definitions, database status with Test connection, and workspace backup |
| `/connections` | Redirect to `/connectors` |
| `/profile` | Structured profile: personal details, summary with "Rewrite with AI" (cost shown first, accept or keep yours), skill chips and skill groups, experience/education/project/certification entries with an inline editor, languages, links and job preferences (total experience from dates, CTC, notice period, work mode, preferred locations). Source badges per field, the source resume with Replace, a per-section compare dialog for a new resume, review confirmation and save |
| `/appearance` | Light/Dark/System, accent and reduced-motion preferences |
| `/onboarding` | Welcome, with "Skip setup for now". App pages redirect here until setup is finished or skipped |
| `/onboarding/connect` | The same provider cards as Connectors: keys are tested and saved encrypted |
| `/onboarding/upload` | Cost note, drop or browse a PDF/DOCX (10 MB), upload and automatic reading with a 5-step progress card and a live preview; without AI the file is kept and details are entered by hand |
| `/onboarding/review` | The Profile form filled from the reading; save opens the Dashboard |

The root now serves Home instead of redirecting to Dashboard. The sidebar and mobile drawer link to implemented destinations. Documents activate Applications in the shared shell. Editing documents/profile warns about unsaved changes when leaving through links or closing the tab.

## Persistence (local MongoDB, D35)

The server connects to `mongodb://127.0.0.1:27017/obairgo`, or to `MONGODB_URI` from `.env.local` (localhost addresses only). When MongoDB is not reachable, workspace pages show a "Start MongoDB" screen with the start command for macOS, Linux and Windows and a Try again button; Home still works.

| Collection | Holds |
| --- | --- |
| `settings` | `workspace`: onboarding, preferences, MCP definitions, job and document order. `ai`: model per task, monthly limit |
| `profile` | The single profile (`_id: "me"`) |
| `jobs`, `documents` | One record per job and per document (with its latest 20 versions); removing a job removes its documents |
| `providers` | One record per AI provider: encrypted key, last four characters, live model list, OpenAI prices typed by the user |
| `usage` | One record per AI call: task, model, tokens, estimated cost, month |
| `resume` | One record `master`: file name, size, type, sha256, GridFS id, pages, words, extracted text (never sent to the browser), reading status, model and cost, the AI draft and whether it was applied or dismissed |
| `resumeFiles` (GridFS) | The resume file itself; replaced when a different file is uploaded |

`WorkspaceProvider` loads `GET /api/workspace`. Each change is compared with the last saved copy (`workspaceDiff` in `src/lib/workspace.js`), and only the difference is sent to `POST /api/workspace`, 150 ms after the last edit. Failed saves stay on the page and retry with backoff; leaving the page while a save is pending asks first, and closing it sends the pending change with a keepalive request. The server sanitizes every value again and enforces the 200-job and 200-document limits. Only the theme is cached in localStorage so the page does not flash.

**Browser migration (D37).** When the database has no workspace yet and the browser still has `obairgo.workspace.v2`, it is imported once (`POST /api/workspace/import`). The browser copy is removed only after the server confirms.

### API

| Route | Methods |
| --- | --- |
| `/api/health` | `GET` database status |
| `/api/workspace` | `GET` load, `POST` save changes |
| `/api/workspace/import` | `POST` one-time browser import (409 if the database already has a workspace) |
| `/api/ai` | `GET` provider status and task models, `PATCH` task models and OpenAI prices |
| `/api/ai/providers/[id]` | `POST` save and test a key (or test the saved key), `DELETE` remove the key |
| `/api/ai/usage` | `GET` this month's usage, `PUT` monthly limit |
| `/api/resume` | `GET` resume details, a draft waiting for review, and the reading and writing models with their usual cost; `POST` upload (multipart, 10 MB) |
| `/api/resume/parse` | `POST` read the resume with the reading model (409 while a reading runs; a finished draft is reused) |
| `/api/resume/draft` | `POST` `{action: "applied" \| "dismissed"}` |
| `/api/profile/summary` | `POST` rewrite the summary with the writing model from profile facts only |

Every route accepts only localhost `Host` headers (DNS rebinding protection), rejects requests from other origins, and requires `application/json` for writes (the upload route accepts only `multipart/form-data`), so other websites cannot call it. No CORS headers are sent.

### API keys and AI (D18–D21, D36–D41)

- **Encryption:** AES-256-GCM with a random IV and the provider id as associated data (`src/lib/server/secret.js`). The key is `OBAIRGO_SECRET_KEY`, created in `.env.local` (mode 600) on the first start by `src/instrumentation-node.js`, which `src/instrumentation.js` imports on Node.js only (Next.js also builds the instrumentation file for the Edge runtime). The browser only receives `••••` plus the last four characters.
- **Key test:** a pasted key is tested by listing the provider's models (no tokens used). It is saved only if the test works. Errors are explained: wrong key, no API credit (with a note that chat plans do not include API use), missing permission, rate limit, no connection.
- **Models (D19, D38, D39):** the lists come from the provider. Tasks: Reading and analysis (default `claude-haiku-5-5`) and Writing (default `claude-opus-5-5`). A choice falls back to the default if its provider is removed.
- **Calls:** `src/lib/server/ai-providers.js` uses the official SDKs. Anthropic requests stream, send `effort` only to models that support it, and on Opus 5.5, Sonnet 5.5 and Fable use server-side fallbacks so a declined request is retried on the recommended model. OpenAI uses the Responses API.
- **Cost (D21, D40, D41):** Anthropic prices are in `src/lib/ai-catalog.js` (checked 2026-11-03); OpenAI prices are typed per model. `runAiTask` records every call in `usage`; `estimateTask` counts input tokens before a call. The monthly limit is optional, warns at 80% and over 100%, and never blocks.
- **Resume reading (D44–D51):** the reading model gets the PDF as a document block (Anthropic) or `input_file` (OpenAI) plus a strict JSON schema; DOCX, and models without PDF input, get the locally extracted text. If a model refuses the file or the schema with a 400 (not billed), the next attempt drops it; the last attempt always asks for JSON without the schema. When every attempt is refused, the error shows the provider's own reason, and the server log records it with the request id. Anthropic's "credit balance is too low" 400 is a billing error and is not retried. Facts are copied exactly; only headline, summary and skill groups may be AI suggestions, and skill groups use only skills from the resume. Date of birth, gender, salary and similar are left out by the prompt and dropped again by `profileFromParsed`. Scanned PDFs have no local text but are still read by the AI.
- **Summary rewrite:** uses the writing model with profile facts only (no contact details or CTC) and is never applied until the user chooses "Use this".

A new workspace is empty: no profile, jobs, documents or scores (D17). Design examples that earlier versions stored (`sample: true` jobs, documents and resume, and the unsaved fictional profile) are dropped when the workspace loads; the user's own records stay. The fictional jobs now live only in `src/lib/home-preview.js`, for the Home page illustration. Manual jobs remain unanalysed, without generated files. Every count and the chart come from the user's own records.

Job-link fetching, matching, generation, live job-board search and DOCX export are not implemented. MCP definitions are preferences, not verified connections.

TXT and JSON downloads are native browser exports. Print/save-PDF uses the browser print dialog. Mail handoff fills recipient/subject/body only; the user attaches files and chooses to send in their mail client. Exports include personal profile and application text. No email is sent by this application.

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

Open http://127.0.0.1:3000. With MongoDB running and Chrome installed, run `npm run test:browser`. It starts its own `next dev` on port 3100 with a temporary `obairgo_e2e_*` database, a random secret key and a separate build folder (`.next-e2e`), and removes the database afterwards; set `OBAIRGO_TEST_URL` to test a server you already started. It covers the browser-data migration, page routes, original asset loading, manual job/stage persistence, email edits, Connectors (limit, invalid key not saved, non-JSON writes refused), resume upload without AI (file kept, a non-resume refused), adding an experience entry and skills and saving the profile, appearance, mobile overflow and drawer dismissal; it saves screenshots under `/tmp/obairgo-ui-checks` (or `OBAIRGO_TEST_OUTPUT`). **Passed on 2026-12-04.**

Completed here: production build with all routes (API routes are dynamic) and **44 unit tests**. Workspace tests cover validation/URL deduplication, the empty first run, job persistence/stages, cascade removal, email version metadata, history retention, defensive hydration, the weekly chart, legacy migration, connector URL restrictions and mail encoding. Backend tests cover encryption and the secret-key file, cost estimates and limits, the change diff, the MongoDB address check, the request guard, sync and import against a temporary `obairgo_test_*` database, and connecting, choosing models, running a task and recording usage with fake providers (no real API calls). Resume tests cover PDF/DOCX text extraction, type and size checks, the same file not stored or read twice, reading with the PDF and falling back to text, the no-AI path, the draft being offered once, and the summary rewrite. Profile tests cover legacy conversion, AI suggestions limited to resume skills, total experience with overlapping roles, compare (including a renamed role) and merge.

Assets: `npm run assets:check` reports all 321 original Figma SVGs and the Inter font present (downloaded 2026-12-04). Checked in the browser on 2026-12-04 at 1440 px and 375 px, Light and Dark: no broken images, no horizontal overflow, app titles 28 px.

## Figma sources and assets

File: `HJJKUUIRrCk6Wpf1u6iXbo`. Full high-fidelity child contexts were fetched when parent frames were sparse, alongside screenshots.

| View | Reference |
| --- | --- |
| Home | `14:135`, navigation/hero and sections `14:136`, `18:192`, `18:215`, `18:263`, `19:298`, `19:361`, `19:404` |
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
