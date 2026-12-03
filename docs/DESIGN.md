# ObairGo — Product Design

> Status: **v0.1, superseded.** The owner reviewed v0.1 and asked for a redesign (white background, gradients, top navigation, a single Figma page). Redesign v0.2 is in progress; its current state, IA and component IDs are in [PROJECT_CONTEXT.md](../PROJECT_CONTEXT.md). This file will be rewritten for v0.2. The v0.1 screens below were removed from Figma.

**Figma file:** [ObairGo — Product Design](https://www.figma.com/design/HJJKUUIRrCk6Wpf1u6iXbo)

## File structure

| Figma page | What it holds |
| --- | --- |
| Cover | File cover |
| Foundations | Color and size tokens, type scale, icon set, all components |
| Phase 1 · AI profile | Screens 01–05 |
| Phase 2 · Job match & apply | Screens 06–12 |

## Screens

### Phase 1 — AI profile

| # | Screen | Purpose |
| --- | --- | --- |
| 01 | Onboarding — Connect AI | Connect a ChatGPT (OpenAI) or Claude (Anthropic) key. Required before anything else. |
| 02 | Onboarding — Upload resume | Upload a PDF/DOCX and watch parsing: text → sections → fields → AI fill. |
| 03 | Profile review | Every field shows its source: **from resume**, **AI-filled** or **needs you**. |
| 04 | Settings — AI providers | Manage keys, pick the default provider, choose a provider per AI task and view each prompt. |
| 05 | Dashboard | Paste a job link, see stats, recent application folders and connection status. |

### Phase 2 — Job match and apply

| # | Screen | Purpose |
| --- | --- | --- |
| 06 | Job search (Apify) | Search job boards through Apify; send any result to match analysis. |
| 07 | Add job by link | Fetch a job post, extract details, find the recruiter email, highlight keywords in the description. |
| 08 | Match report | ATS match %, target %, missing keywords ranked by importance, matched keywords. |
| 09 | Tailored ATS resume | Before/after match score, keywords added, ATS-safe format, resume preview. |
| 10 | Cover letter | Tone and length controls, editable letter, send panel with recruiter email. |
| 11 | Application folder | All files for one job, apply checklist, activity log. |
| 12 | Applications | Every application folder with status filters. |

## Design decisions to confirm

1. **Honest tailoring.** Missing keywords have a "Have it" checkbox on the match report. Only keywords the user ticks go into the tailored resume, so the AI never invents experience.
2. **No auto-sending.** ObairGo opens the user's own mail app with the recruiter email, subject and attachments filled in. It does not send email itself.
3. **API keys, not account login.** ChatGPT and Claude chat accounts cannot be connected to other apps, so ObairGo asks for an API key and links to the page where the user can create one.
4. **Local first.** Keys are stored encrypted in the local MongoDB. Each application folder is one document (job, match report, resume and letter together) so one read loads the whole folder, and it can also be exported as files to `~/ObairGo/applications/<job>/`.

## Design system

**Type:** Bricolage Grotesque (display and headings), Geist (UI and body), Geist Mono (keywords, data, paths).

**Color tokens** (Figma variables, collection `ObairGo Color`):

| Token | Use |
| --- | --- |
| `brand/*` | Green "Go" accent: primary actions, matched keywords, success |
| `ai/*` | Violet: anything produced by AI (AI-filled fields, added keywords, AI buttons) |
| `source/resume*` | Blue: values that came straight from the resume |
| `warning/*` | Amber: values that need the user |
| `danger/*` | Red: missing keywords |
| `bg/*`, `text/*`, `border/*` | Neutral warm-paper surfaces and dark sidebar |

**Size tokens** (collection `ObairGo Size`): `space/2` to `space/48`, `radius/sm` (8) to `radius/full`.

**Components:** Button (Primary, Secondary, Ghost, AI, Dark), Source Badge, Form Field, Nav Item, Keyword Chip (Matched, Missing, Added), Logo, Sidebar, Provider Card, Application Card, Job Result Row, plus 30 icons.

## Not designed yet

- Empty states (no resume, no applications yet) and error states (invalid key, a job page that cannot be read)
- Mobile layout
- General Settings page
