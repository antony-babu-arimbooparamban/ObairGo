# ObairGo — Project Context (read this first)

> **What this file is.** The single, self-contained handoff for ObairGo. Anyone (a person, Claude on another account, ChatGPT, any AI assistant) should be able to read **only this file** and continue the work. It is also the project's backup.
>
> **Rule:** update this file after every meaningful change (a decision, an answer from the owner, a design or code milestone) and commit it with that change.

**Last updated:** 2026-12-03

---

## 0. Snapshot

| | |
| --- | --- |
| **Stage** | Incremental Next.js implementation, explicitly requested by the owner after the Figma draft. |
| **Working on** | Step 1 source prepared: Next.js JavaScript setup, shared navigation shell, responsive Dashboard, themes, search/filter and manual browser drafts. Production build and five unit tests passed with cached dependencies; original asset/font downloads and browser verification remain blocked by environment restrictions. See docs/IMPLEMENTATION.md. |
| **Next** | Install dependencies and download assets with network access → production build and desktop/mobile/Dark visual verification → full Jobs workspace, then the remaining modules and MongoDB/AI integrations. |
| **Repo** | `/Users/work/self works/ObairGo` (git, branch `main`, not pushed anywhere yet) |
| **Figma** | https://www.figma.com/design/HJJKUUIRrCk6Wpf1u6iXbo (one page: "ObairGo") |

---

## 1. Product in one paragraph

ObairGo (*obair* = "work") is an **open-source, AI-driven job portal**. The user connects **their own** ChatGPT (OpenAI) or Claude (Anthropic) API key, uploads a resume once, and ObairGo turns it into a structured profile. For every job they add (by link, by search, or by hand), ObairGo extracts ATS keywords, shows a **match %** against the resume, ranks the **missing keywords**, and generates an **ATS-friendly resume** and a **cover letter** for that job. Everything about one job (match, files, recruiter email, status) lives together. Jobs can also be found through **Apify** (via MCP).

---

## 2. Requirements (from the owner)

### Phase 1 — AI profile
1. **Connect AI (mandatory, the main feature).** Fields to connect ChatGPT/OpenAI and Claude/Anthropic with an API key or token, with links to where each key is created. Nothing AI-powered runs until one is connected.
2. **Upload resume → parse → fill the profile fields** (contact, headline, summary, skills, experience, education, projects, certifications, languages, links).
3. **AI fills the fields the parser missed**, using purpose-built prompts. Each field shows where its value came from: *from resume*, *AI-filled*, or *needs you*.

### Phase 2 — Job match and apply
1. Paste a **job link** → fetch the post → extract title, company, location, description, requirements, and the **recruiter email** if present.
2. Extract **ATS keywords**, rank them, show **match %**, **missing keywords ranked**, and a **target %**.
3. Buttons: **Generate ATS resume** for this job and generate the **"JD coding"** documents, which the owner confirmed are a **cover letter plus a short email draft** to the recruiter.
4. Show the recruiter email when one is found.
5. Keep everything per job together, browsable one by one.
6. **Job search through Apify MCP** on LinkedIn, Indeed, Naukri, Google Jobs, Apna, and other strong but less-known job sites (see D11).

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

---

## 6. Information architecture (v0.2, in progress)

**Website (public, e.g. GitHub Pages)**
- **Home** — nav (How it works, Features, Connectors, Open source, GitHub, Get started) · hero with gradient glow + product-shot collage · works-with strip (OpenAI, Anthropic, Apify, MongoDB) · how it works (4 steps) · feature bento · connectors band · open-source call to action · install steps · footer.

**Onboarding** (first run of the local app; no sign-in)
0. **Welcome** — short version of the Home pitch inside the app, "Get started" button.
1. **Connect AI** — OpenAI and/or Anthropic key, model, test connection. Required.
2. **Upload resume** — PDF/DOCX, live parse progress (text → sections → fields → AI fill), then into Profile review.

**App — target navigation (D14)**: left sidebar with Dashboard · Jobs · Applications · Connectors; profile via avatar and theme controls accessible through Appearance. Current v0.3 app screens use the sidebar. Earlier top-nav explorations are preserved in Archive. The Jobs history list is a separate inner panel, not the global sidebar.
- **Dashboard** — stat cards (applied, saved, resumes created, average match, responses) · gradient "add a job" banner · pipeline by stage (Saved → Applied → Interview → Offer → Rejected) · applications over time · top missing skills · recent jobs.
- **Jobs** — top: mini dashboard of searched jobs + **+ Add job**. Left: **job tabs** (history list, one per job, showing stage and match). Right: **one scrolling view** for the selected job: header + **stage selector** · match ring (current vs target) · resume match keywords with "Have it" · **creatives: ATS resume, cover letter, email draft** (generate / regenerate / download; email opens in the user's mail app) · job profile/JD with keyword highlights · recruiter email · activity.
- **+ Add job** (modal) — tabs: **Paste link** · **Search (Apify MCP:** LinkedIn, Indeed, Naukri, Google Jobs, Apna, more**)** · **Enter manually**; results go straight into a new job tab.
- **Applications** — library of every generated resume, letter and email draft (thumbnails, job, match, stage, filters).
- **Connectors** — **AI providers** (OpenAI, Anthropic; key, model, default, token usage and monthly limit, add key) · **MCP servers** (Apify MCP connected; URL/token; "try a search"; add MCP server) · **Database** (local MongoDB URI, test).
- **Profile** (from the avatar) — profile fields with source badges · resume file · **Appearance**: Light / Dark / System + accent color swatches.

---

## 7. Design system (Figma)

**Type:** Bricolage Grotesque (display, headings) · Geist (UI, body) · Geist Mono (keywords, data, paths).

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
- Feedback, exports, saving, model selection and connection tests are **designed behaviors**, not implemented features. The frames are editable; no wired click-through prototype was created.
- Sample dataset: 38 tracked = 12 Saved + 18 Applied + 3 Interview + 1 Offer + 4 Rejected; 26 applications sent and 8 responses (31%). Keep these examples consistent when expanding the designs.
- Visual/structural checks covered product font families, editable text/components/vector hierarchy, clipping, button labels, sidebar widths, theme contrast and mobile provider controls. Current audited views contain no flattened full-UI image fills.
- Nested layout overrides inside the old desktop Provider Card did not persist reliably in the Figma runtime. Use the dedicated Mobile Provider Card `55:6523` for narrow layouts.
- Git commits remain blocked in this environment by `.git/index.lock` write permission; edited Markdown files are saved locally. Nothing was pushed.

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

### Still open (smaller; ask when the related work starts)

| # | Question |
| --- | --- |
| Q9 | Which extra lesser-known job sites to include besides Apna (research which Apify actors exist, then confirm with the owner)? |
| Q10 | Default country/region for job search (India?) |

---

## 10a. Current implementation

The owner requested the remaining pages on 2026-12-03. Next.js App Router, JavaScript and CSS now cover Home, Dashboard, Jobs, Applications, Connectors, Profile, Appearance, onboarding and resume/letter/email editors. `/connections` redirects to Connectors. See [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md).

- Shared browser-local workspace: manual jobs, stage changes, skill confirmation, profile, preferences, connector definitions, document editing and versions. Previous manual drafts migrate into this workspace.
- Real local TXT/JSON downloads, browser print/PDF and explicit mail-app handoff; no automatic mail or attachments. Sample data and analysis remain labelled.
- AI, Apify, resume parsing, MongoDB, key encryption and DOCX conversion are pending. No API key is stored or transmitted. Resume selection stores filename/size only.
- Production build and 11 Node tests pass. Original 66 Dashboard SVGs and three fonts are present. 255 added original Figma SVGs could not download due to DNS restrictions. Localhost binding and Chrome launch are restricted; visual/interaction verification is pending.
- Runtime assets use local paths; temporary Figma URLs are download inputs only. Preserve original SVG geometry.

## 11. Next steps

1. Retrieve the additional original SVGs with `npm run assets:download`, check assets, start the server and run `npm run test:browser`. Compare desktop/mobile/Dark renders against Figma and fix any visual differences.
2. Connect the local backend: MongoDB, encrypted API key storage, OpenAI/Anthropic and resume parsing. Replace preview-only provider actions and sample analysis with actual results.
3. Implement job extraction/Apify search, document generation and DOCX export. Research actor availability and default region before implementing search.
4. Add the official Apache-2.0 LICENSE before publication. Do not push or publish without explicit instruction.

---

## 12. Repository

```
ObairGo/
├── src/app/               App Router pages, root layout and CSS
├── src/components/        shared shell, UI controls and Dashboard components
├── src/lib/               sample data and validated local draft helpers
├── public/                original Figma assets/fonts after download
├── scripts/               asset download/check and browser verification
├── tests/                 draft validation and storage tests
├── package.json
├── package-lock.json
├── next.config.mjs
├── jsconfig.json
├── PROJECT_CONTEXT.md
├── README.md
└── docs/                  requirements, design inventory and implementation status
```

Earlier commits include a Claude co-author trailer; that history does not prescribe authorship for future changes. No remote is configured and nothing has been pushed. Do not push or publish without the owner’s explicit instruction.
