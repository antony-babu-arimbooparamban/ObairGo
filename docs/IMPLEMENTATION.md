# Frontend implementation

Updated 2026-12-04. The complete frontend page set is coded from the Figma references. The production build, 14 unit tests and the browser check pass. Since 2026-12-04 the workspace starts empty (D17), app page titles are 28 px (D15) and all original Figma assets are present.

## Pages and working local behavior

| Route | Behavior |
| --- | --- |
| `/` | Public Home: product preview, feature sections, setup links and footer |
| `/dashboard` | Shared navigation, derived workspace counts, pipeline links and manual job entry; an eight-week chart of jobs marked Applied and jobs that got a response, built from each job's stage history; empty states when there is no data |
| `/jobs` | Search/filter, job selection, manual entry, stage tracking, description, related files and activity; removal cascades documents. The match ring fills to the job's score (CSS conic gradient) |
| `/applications` | Search, file-type/stage filters, sorting, selection and JSON bundle export |
| `/documents/[id]` | Resume/letter text editing, email composer, save/restore version history, TXT download, print/PDF and user-initiated mail app handoff |
| `/connectors` | Ephemeral provider-key inputs, model choice, honest unavailable test states, HTTPS MCP definitions, local database URI preference and workspace backup |
| `/connections` | Redirect to `/connectors` |
| `/profile` | Editable profile, badges for what the user added or edited, review confirmation and local save |
| `/appearance` | Light/Dark/System, accent and reduced-motion preferences |
| `/onboarding` | Welcome, with "Skip setup for now". App pages redirect here until setup is finished or skipped |
| `/onboarding/connect` | Provider setup preview with clear backend limitation |
| `/onboarding/upload` | PDF/DOCX selection, 10 MB validation, or continue to enter details by hand |
| `/onboarding/review` | Reviewed profile save and Dashboard handoff |

The root now serves Home instead of redirecting to Dashboard. The sidebar and mobile drawer link to implemented destinations. Documents activate Applications in the shared shell. Editing documents/profile warns about unsaved changes when leaving through links or closing the tab.

## Persistence and scope

`obairgo.workspace.v2` holds jobs, documents and their latest 20 versions, profile, preferences, nonsecret connector definitions and resume metadata in localStorage. Legacy Dashboard drafts migrate. Corrupt or missing storage starts an empty workspace. Storage failure keeps session changes and shows a warning. This is single-browser storage, not a database or multi-tab synchronization service.

A new workspace is empty: no profile, jobs, documents or scores (D17). Design examples that earlier versions stored (`sample: true` jobs, documents and resume, and the unsaved fictional profile) are dropped when the workspace loads; the user's own records stay. The fictional jobs now live only in `src/lib/home-preview.js`, for the Home page illustration. Manual jobs remain unanalysed, without generated files. Every count and the chart come from the user's own records.

AI calls, encrypted key storage, resume extraction, live job-board search, MongoDB operations, automatic generation and DOCX conversion are not implemented. Provider tests clear ephemeral key inputs and explain that no connection was made. Keys are never saved or sent. Resume selection retains only a filename/size, not file contents, and never pretends parsing completed. MCP definitions and the local database URI are preferences, not verified connections.

TXT and JSON downloads are native browser exports. Print/save-PDF uses the browser print dialog. Mail handoff fills recipient/subject/body only; the user attaches files and chooses to send in their mail client. Exports include personal profile and application text. No email is sent by this application.

## Run and validate

Use Node.js 20.9 or newer:

```sh
npm install
npm run assets:download
npm run assets:check
npm test
npm run build
npm run dev
```

Open http://127.0.0.1:3000. With the server running and Chrome installed, run `npm run test:browser` in another terminal. The browser script covers page routes, original asset loading, manual job/stage persistence, email edits, appearance, mobile overflow and drawer dismissal; it saves screenshots under `/tmp/obairgo-ui-checks` (or `OBAIRGO_TEST_OUTPUT`). It starts from an empty workspace, skips onboarding, and checks the document editor with a draft it stores for its test job. **Passed on 2026-12-04.**

Completed here: production build with all routes and **14 unit tests** covering validation/URL deduplication, the empty first run, job persistence/stages, cascade removal, email version metadata, history retention, defensive hydration, dropping stored design examples, the weekly activity chart, legacy migration, connector URL restrictions and mail encoding.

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

No remote push or deployment was performed. Repository metadata write restrictions previously blocked commits; source files remain available in the working tree.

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
