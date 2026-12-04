# Frontend implementation

Updated 2026-12-03. The owner requested the remaining pages after the initial Dashboard. The complete frontend page set is now coded from the Figma references. Production compilation and unit tests pass; browser and visual checks remain pending.

## Pages and working local behavior

| Route | Behavior |
| --- | --- |
| `/` | Public Home: product preview, feature sections, setup links and footer |
| `/dashboard` | Shared navigation, derived workspace counts, pipeline links and manual job entry; illustrative activity chart |
| `/jobs` | Search/filter, job selection, manual entry, stage tracking, real skill confirmation, description, related files and activity; removal cascades documents |
| `/applications` | Search, file-type/stage filters, sorting, selection and JSON bundle export |
| `/documents/[id]` | Resume/letter text editing, email composer, save/restore version history, TXT download, print/PDF and user-initiated mail app handoff |
| `/connectors` | Ephemeral provider-key inputs, model choice, honest unavailable test states, HTTPS MCP definitions, local database URI preference and workspace backup |
| `/connections` | Redirect to `/connectors` |
| `/profile` | Editable profile, source examples, review confirmation and local save |
| `/appearance` | Light/Dark/System, accent and reduced-motion preferences |
| `/onboarding` | Welcome |
| `/onboarding/connect` | Provider setup preview with clear backend limitation |
| `/onboarding/upload` | PDF/DOCX selection, 10 MB validation, sample selection and manual review |
| `/onboarding/review` | Reviewed profile save and Dashboard handoff |

The root now serves Home instead of redirecting to Dashboard. The sidebar and mobile drawer link to implemented destinations. Documents activate Applications in the shared shell. Editing documents/profile warns about unsaved changes when leaving through links or closing the tab.

## Persistence and scope

`obairgo.workspace.v2` holds jobs, documents and their latest 20 versions, profile, preferences, nonsecret connector definitions and resume metadata in localStorage. Legacy Dashboard drafts migrate. Corrupt/unsupported storage falls back to labelled design examples. Storage failure keeps session changes and shows a warning. This is single-browser storage, not a database or multi-tab synchronization service.

Initial profiles, jobs, documents and match scores are fictional design examples. Manual jobs remain unanalysed, without generated files. Confirming skills does not alter a match score or generate claims. Counts reflect current local records; the eight-week chart is explicitly illustrative.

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

Open http://127.0.0.1:3000. With the server running and Chrome installed, run `npm run test:browser` in another terminal. The browser script covers page routes, original asset loading, manual job/stage persistence, email edits, appearance, mobile overflow and drawer dismissal; it saves screenshots under `/tmp/obairgo-ui-checks`. These assertions have not passed here because Chrome cannot launch.

Completed here: production build with all routes and **11 unit tests** covering validation/URL deduplication, job persistence/stages, cascade removal, email version metadata, history retention, defensive hydration, legacy migration, connector URL restrictions and mail encoding.

Environment limits: localhost binding fails with EPERM and Chrome exits during launch. External DNS blocks the new original SVG downloads. The original 66 Dashboard SVGs and three fonts are present; asset verification reports **255 additional SVGs missing**. No final rendered visual match or browser interaction verification is claimed. Retrieve assets before assessing the design.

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

All font roles use `Inter, sans-serif`. Supporting text stays 14 px regular; form values use the body style. Page titles reduce to 40 px on mobile. The miniature Home product illustration retains its scaled text hierarchy. The asset downloader retrieves the full Inter variable TTF and OFL license from Google Fonts' source repository. Earlier font families are unused. Browser visual verification remains pending due to the existing environment restrictions.
