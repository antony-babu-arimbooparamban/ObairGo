# ObairGo — Product Design

> **v0.3 design draft ready for owner review — 2026-12-03.** The complete product flow is represented by editable Figma text, components, vectors and auto-layout. No application code or wired click-through prototype has been created.

[Start here: design review board](https://www.figma.com/design/HJJKUUIRrCk6Wpf1u6iXbo?node-id=51-6910) · [Dashboard](https://www.figma.com/design/HJJKUUIRrCk6Wpf1u6iXbo?node-id=24-532) · [Whole file](https://www.figma.com/design/HJJKUUIRrCk6Wpf1u6iXbo?node-id=2-2)

All designs remain on the single **ObairGo** page (`2:2`). The current draft contains **57 screen/state layouts**: 17 core desktop, 3 supporting dialogs, 20 feedback states, 15 mobile layouts, one compact layout and one Dark dashboard. Component masters, the review board and archived explorations are excluded from that count.

## Core desktop screens

| Screen | Node | Designed behavior |
| --- | --- | --- |
| Public Home | `14:135` | Product pitch, editable sidebar Jobs preview, features, connectors, install/open-source content and footer |
| Welcome | `21:328` | Introduce the local setup flow; no sign-in |
| Connect AI | `21:397` | Provider key, model selection, test, default provider and example usage |
| Upload resume | `22:473` | PDF/DOCX upload, parsing progress, field-source preview and review action |
| Review profile | `37:4134` | Review/edit source-labelled fields and AI suggestions before saving |
| Dashboard | `24:532` | Sidebar, quick job link, metrics, pipeline, chart, recent jobs and missing skills |
| Jobs | `25:697` | Global sidebar, inner job history, selected-job match, stages, files, JD, recruiter and activity |
| Add job: Paste link | `27:1483` | Fetch/analyze, extraction preview and save to Jobs |
| Add job: Search | `27:1959` | Apify board filters, role/location, result list, view-post and AI analysis actions |
| Add job: Enter manually | `41:5167` | Required title/company/JD; optional location, work mode, salary, source and recruiter; save-only or save/analyze |
| Applications | `35:3340` | File library, search/type/stage filters, selection, export and job context |
| Connectors | `36:3555` | AI providers, MCP servers, connection tests, usage estimates and local database |
| Profile | `37:3749` | Contact, headline, summary, skills, experience, education, projects, certifications, languages, links and preferences |
| Appearance | `38:4229` | Light/Dark/System, accent samples and reduced-motion preference |
| ATS resume editor | `38:4361` | Single-column text preview, editing, template/length/tone controls, confirmed keywords, save version and PDF/DOCX export |
| Cover letter editor | `42:4820` | Editable letter, tone/length/recipient controls, regeneration, versions and export |
| Recruiter email editor | `42:4935` | To/subject/body, copy/regenerate, separate attachment download and mail-app handoff |

## Supporting dialogs and responsive layouts

| Layout | Node |
| --- | --- |
| Add MCP server | `50:6424` |
| Explain match scores | `50:6463` |
| Change job stage | `50:6482` |
| Dark dashboard | `46:6336` |
| Compact sidebar dashboard | `50:6512` |
| Mobile Dashboard | `44:5407` |
| Mobile Jobs | `44:5464` |
| Mobile selected job | `44:5559` |
| Mobile navigation drawer | `44:5651` |
| Mobile Applications | `45:5606` |
| Mobile Connectors | `45:5746` |
| Mobile Profile | `45:5895` |
| Mobile document review | `45:6110` |
| Mobile Welcome | `46:6046` |
| Mobile Connect AI | `46:6068` |
| Mobile Upload resume | `46:6110` |
| Mobile Review profile | `46:6144` |
| Mobile Appearance | `46:6204` |
| Mobile Add job | `46:6247` |
| Mobile public Home | `46:6290` |

Mobile layouts establish the responsive patterns; they do not enumerate every desktop modal or editor permutation at every width.

## Empty, progress and recovery states

These share an editable Feedback Panel, with specific copy, recovery actions and destructive confirmations. They are state references rather than a connected live application.

| State | Node |
| --- | --- |
| No jobs yet | `43:5013` |
| No application files | `43:5038` |
| No search results | `43:5063` |
| Invalid AI key | `43:5088` |
| Job page unavailable | `43:5113` |
| Search connector missing | `43:5138` |
| Generation failed | `43:5163` |
| Generation in progress | `43:5188` |
| Profile saved | `43:5213` |
| Duplicate job | `43:5238` |
| Database unavailable | `43:5263` |
| Unsaved changes | `43:5288` |
| Remove job confirmation | `43:5313` |
| Export selection reference | `43:5338` |
| Version history reference | `43:5363` |
| Recruiter email missing | `43:5388` |
| Resume upload failed | `43:5413` |
| Search service failed | `43:5438` |
| No network connection | `43:5463` |
| Disconnect provider confirmation | `43:5488` |

## Navigation and layout rules

- **Desktop:** 224 px left sidebar with Dashboard, Jobs, Applications and Connectors. Avatar opens Profile; Appearance stays available through the footer/profile. The 1664 px desktop references contain a 1440 px content area; implementation should use fluid content sizing.
- **Compact:** 80 px icon rail. The 1024 px reference demonstrates the reduced navigation. Provide destination tooltips and accessible names during implementation.
- **Mobile:** 390 px references use a menu/drawer, stacked cards and forms. The Jobs list and selected-job detail become separate screens. Key mobile buttons are 44 px tall and drawer destinations 48 px.
- Suggested implementation breakpoints: expanded at 1280 px and above, compact from 768–1279 px, drawer below 768 px. Verify fluid layouts across those ranges during development.
- Long views scroll. Keep navigation accessible and restore the relevant job position when going back.
- The public website retains its own top navigation. Onboarding uses guided steps rather than the application sidebar.

## Enhancements in this draft

| Enhancement | Purpose |
| --- | --- |
| Duplicate-job detection | Open an existing saved job instead of adding a second copy |
| Manual job fallback | Continue when a job URL is expired, blocked or requires sign-in |
| Match explanation | Distinguish profile and tailored-document estimates; avoid implying a hiring guarantee |
| Source-labelled profile review | Make resume extraction, AI suggestions and missing fields visible |
| Versioned document editing | Preserve earlier drafts when regenerating or saving edits |
| Safe mail handoff | Open recipient/subject/body; download and manually attach files; the user sends |
| Explicit destructive confirmation | Explain removal of jobs/files and provider disconnection |
| Recovery actions | Preserve saved work and offer retry, settings or manual entry as appropriate |
| Connection and usage context | Show test actions and distinguish locally tracked usage estimates from billing |
| Responsive and theme references | Establish expanded/compact/drawer patterns and prove Dark theme contrast |

## Visual system

Preserve the pure white Light canvas, green brand gradients, cool borders and light surfaces. Dark surfaces belong to Dark mode only.

| Role | Design language |
| --- | --- |
| All text | Inter (since 2026-12-04, D16; Bricolage Grotesque and Geist retired). The 14 Figma text styles keep their sizes. |
| Brand, success, matched | Green |
| AI output/actions | Violet |
| Resume-sourced values | Blue |
| Needs user input | Amber |
| Missing keywords/destructive actions | Red |

Reuse existing color/size variables, text styles, gradient paints and vector icon components. The new app-pattern masters supplement the earlier component board:

| Component | Node |
| --- | --- |
| App Sidebar | `34:3271` |
| Plain Input | `36:3531` |
| MCP Server Row | `36:3535` |
| Profile Entry | `37:3738` |
| Theme Choice | `38:4221` |
| Feedback Panel | `43:4989` |
| Mobile Metric | `44:5692` |
| Mobile Provider Card | `55:6523` |

The Mobile Provider Card is purpose-built for narrow widths. Nested layout overrides on the original desktop Provider Card did not persist reliably, so do not reuse that workaround.

## Canvas organization

| Section | Node |
| --- | --- |
| Website | `14:134` |
| Onboarding | `21:327` |
| Dashboard, Jobs and entry | `24:531` |
| Library and Connectors | `35:3339` |
| Profile and Appearance | `37:3748` |
| Document studio | `38:4360` |
| Feedback states | `43:5012` |
| Mobile workspace | `44:5406` |
| Mobile setup/preferences | `46:6045` |
| Dark preview | `46:6335` |
| Compact sidebar | `50:6511` |
| Connection/match dialogs | `50:6423` |
| New app patterns | `51:6528` |
| Earlier top-nav archive | `51:6527` |

The archived Applications `29:2457`, Connectors `31:2812` and Profile `32:3026` are preserved as earlier explorations. Use the current core-screen IDs for implementation. Home's Screen slot `14:211` now contains the scaled editable sidebar Jobs clone `51:6529`.

## Validation and review boundary

- Inspected screen hierarchy, editable text/components/vector layers, font families and token/style bindings. Audited views contain no flattened full-UI image fills.
- Visually reviewed core desktop, mobile, compact, Dark and feedback compositions. Fixed sidebar width, upload-footer clipping, mobile provider clipping, feedback labels and Dark selected-nav contrast.
- Sample data is illustrative: 38 tracked = 12 Saved + 18 Applied + 3 Interview + 1 Offer + 4 Rejected; 26 applications sent; 8 responses (31%). Match examples are 78% profile / 92% tailored document.
- **Owner sign-off is pending.** These are editable design frames; AI requests, fetching, connection tests, forms, exports, saving and navigation are not running app features. There is no wired click-through prototype.
- Exact match-score weighting, actor availability, default region, mail-client behavior and export fidelity need implementation decisions and testing. Sample India/Bengaluru content does not establish the default search region.
- After design review, continue with Next.js JavaScript and local MongoDB. Do not publish or push without the owner's instruction.

[PROJECT_CONTEXT.md](../PROJECT_CONTEXT.md) remains the complete project handoff and decision history.
