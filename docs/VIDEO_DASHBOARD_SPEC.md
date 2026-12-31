# Video Operations Dashboard — Product Requirements & Technical Specification

**Project:** Dashboard for Tanvir Hasan's voiceless 2D minimal story short-video operation
**Platforms:** YouTube Shorts, Facebook Reels, Instagram Reels, TikTok
**Document version:** 1.0 (draft for Tanvir's review), 31 December 2026
**Status:** Draft. Nothing in this document authorizes publishing anything.

---

## 0. Instructions for the builder (read first)

1. Build this app **phase by phase** in the order of section 14: Phase 1 (MVP, no platform APIs) → Phase 2 (YouTube + Meta publishing and native sync) → Phase 3 (analytics, agent API hardening, optional extras). Finish and demo each phase before starting the next.
2. **Do not skip, simplify or reinterpret any requirement.** If a requirement is unclear, conflicts with another, or cannot be built as written, stop and ask Tanvir. List every deviation you make in a `DEVIATIONS.md` file.
3. The **hard rule** of this system: **nothing is ever published, scheduled for publishing, or marked publishable without Tanvir's explicit approval**, and approval is bound to the SHA-256 hash of the exact video file. Publishing additionally requires a separate, explicit "Publish" confirmation by an authorized human. Implement this on the server, not only in the UI, and write the tests in section 10.6 before building any publishing code.
4. AI agents (API keys) and background jobs can **never** approve, confirm publishing, publish, or change approval settings. Enforce this in code and test it.
5. Use the stack in section 1.5 unless Tanvir says otherwise.
6. **Never invent statistics.** If a metric is unavailable, show "Unavailable" (Bengali: "পাওয়া যায়নি"), never 0 and never an estimate.
7. UI text is English by default with a full Bengali toggle (section 12.4). All UI strings go through the i18n layer from day one.
8. Keep secrets server-side only. Never log tokens, API keys or encryption keys.
9. At the end of each phase, deliver: deployed preview URL, test results, a short checklist of acceptance criteria (section 14) marked pass/fail, and known issues.

---

## 1. Overview, goals and non-goals

### 1.1 Context

Tanvir runs (with a marketing team and AI video agents such as "Main Video Agent" and "Love Story") a set of short-form video pages. Each page has its own story niche. The videos are **voiceless 2D minimal stories**: black background, one or two small white stickman/geometric characters, emotion told through movement, minimal spotlight text, copyright-free tones and SFX, no voiceover, all-ages audience. Format: 9:16, 1080×1920, 30 fps, MP4 (H.264 + AAC).

The number of pages (2–3 at the start vs 10+) and the posting cadence per page (one video every ~10 days vs more frequent) are **not decided yet**. The dashboard must support **any number of pages** and **any cadence per page** as configuration.

Production pipeline (from the architecture report):

1. Idea + twist/ending → 2. Beat sheet (0–3 s hook, setup, struggle, turn, loop ending) → 3. JSON scene spec (8–12 shots) → 4. Spec validation → 5. Render with Remotion + FFmpeg mix on Tanvir's Windows laptop (Task Scheduler: at logon and daily 21:00, "run if missed") → 5b. Backup render on GitHub Actions if the laptop heartbeat is missing for 12 h or the laptop reports a failure → 6. Automatic QC → 7. Tanvir's review → 8. Approval bound to file hash → 9. Packaging (title, cover, caption, hashtags, first comment) per platform → 10. Separate publish confirmation → 11. Post (API or manual) → 12. Weekly stats → next ideas.

A private GitHub repo connects the agents, the laptop and GitHub Actions. Until the dashboard exists, the repo folders act as the dashboard; the dashboard must therefore **sync with the repo** (section 9).

### 1.2 Goals

- One place where Tanvir sees every page, every video and its exact stage, and what needs his attention today.
- A review and approval workflow that makes unapproved publishing technically impossible.
- Calendar planning per page and across all pages, with drag-to-reschedule.
- Render monitoring: laptop health, heartbeat, Actions fallback, logs, retries.
- Packaging per platform with character/hashtag limits.
- Publishing to YouTube, Facebook and Instagram through official APIs (after approval + publish confirmation), and a manual helper for TikTok.
- Import of posts made natively in YouTube Studio / Meta Business Suite / TikTok app, so the dashboard stays the single record.
- Analytics per video, page and platform from real platform data, stored as weekly snapshots.
- A scoped, authenticated API for AI agents to create ideas/specs, update allowed statuses and attach packaging.
- Asset and sound libraries with required license records.
- Full audit log.

### 1.3 Non-goals

- The dashboard does **not** render videos (rendering stays on the laptop / GitHub Actions). It may show a lightweight storyboard preview of a spec (section 3.6).
- No AI generation inside the dashboard in v1.
- No TikTok API posting (manual only; see 8.5).
- No browser automation of any platform, Meta Business Suite, YouTube Studio or Meta Muse.
- No automatic publishing without a human publish confirmation.
- No payments, ads or monetization management.

### 1.4 Users

Tanvir (Owner), optionally an Admin, the marketing team (Editors), optional Reviewers, Viewers, AI agents (API keys), and machines (laptop render node, GitHub Actions) using node tokens.

### 1.5 Stack (required unless Tanvir changes it)

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router), TypeScript (strict) |
| UI | Tailwind CSS + shadcn/ui; dark theme default, light optional |
| i18n | next-intl (or equivalent) with `en` and `bn` message files |
| Database | PostgreSQL (Supabase or Neon) via Prisma ORM |
| Auth | Auth.js (NextAuth) with email magic link + Google sign-in; invite-only |
| File storage | Supabase Storage or Cloudflare R2 (S3-compatible), private buckets + signed URLs |
| Background jobs | Inngest (preferred) or Vercel Cron hitting protected cron routes; must support scheduled and delayed jobs |
| Validation | Zod (+ Ajv for the scene-spec JSON Schema) |
| Video metadata | ffprobe (via a job worker) or mp4 parsing library for duration/resolution/codecs |
| Hashing | Node `crypto` SHA-256, streamed |
| Charts | Recharts (or shadcn charts) |
| Drag and drop | dnd-kit |
| Tests | Vitest (unit), Playwright (e2e) |
| Hosting | Vercel or similar (open question, section 16) |

### 1.6 Glossary

- **Page**: one niche brand (e.g. "Mother's Warmth"). A page can have one account per platform (YouTube channel, Facebook Page, Instagram professional account, TikTok account).
- **Video**: one story produced for one page, in one language variant.
- **Scene spec**: the JSON file that fully describes a video's animation and sound (section 7).
- **Render**: one output file produced from one spec version by one render node.
- **Content approval**: Tanvir's approval of a specific render, bound to its SHA-256.
- **Publish confirmation**: a separate human action that authorizes posting an approved video to specific platforms at a specific time.
- **Packaging**: per-platform title, caption/description, hashtags, cover, first comment.
- **Render node**: the laptop or GitHub Actions.
- **Native post**: a post published directly in YouTube Studio, Meta Business Suite or the TikTok app, later imported by sync.

---

## 2. Roles and permissions

### 2.1 Roles

| Role | Who | Summary |
|---|---|---|
| **OWNER** | Tanvir (exactly one active Owner) | Everything, including final content approval, publish confirmation, connections, team, settings, API keys. |
| **ADMIN** | Trusted deputy (optional) | Manage pages, team (except Owner), settings, connections. Can do content approval / publish confirmation **only if** the Owner grants the per-user flag `canApprove` / `canPublish`. |
| **EDITOR** | Marketing team | Ideas, beat sheets, specs, packaging, calendar proposals, first check (pre-review), comments. Cannot approve or publish. |
| **REVIEWER** | Optional second pair of eyes | View everything in assigned pages, add timestamped comments, mark "first check passed". Cannot approve or publish. |
| **VIEWER** | Read-only stakeholder | View dashboards, calendar, posted library, analytics. No edits. |
| **AGENT** | AI agent via API key | Create/update ideas, beat sheets, specs, packaging drafts; request renders; read statuses. **Never** approve, confirm publish, publish, delete, manage users/keys/connections. |
| **NODE** | Laptop / GitHub Actions via node token | Heartbeat, claim render jobs, upload render results, report logs. Nothing else. |
| **SYSTEM** | Background jobs | Render fallback dispatch, sync, scheduled publishing of already-confirmed posts, snapshots. **Never** approves or confirms. |

### 2.2 Permission matrix

Legend: ✔ allowed, ✖ denied, ◐ allowed only if Owner granted the flag, A = assigned pages only.

| Action | OWNER | ADMIN | EDITOR | REVIEWER | VIEWER | AGENT | NODE |
|---|---|---|---|---|---|---|---|
| View pages, calendar, videos, library, analytics | ✔ | ✔ | ✔ | A | ✔ | ✔ (read scopes) | ✖ |
| Create/edit/archive pages, cadence | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Create/edit ideas, assign to page | ✔ | ✔ | ✔ | ✖ | ✖ | ✔ (scope ideas:write) | ✖ |
| Write/edit beat sheets and specs | ✔ | ✔ | ✔ | ✖ | ✖ | ✔ (scope specs:write) | ✖ |
| Queue / retry render | ✔ | ✔ | ✔ | ✖ | ✖ | ✔ (scope renders:request) | ✖ |
| Upload a render manually | ✔ | ✔ | ✔ | ✖ | ✖ | ✖ | ✔ (own jobs) |
| Comment on review (timestamped) | ✔ | ✔ | ✔ | A | ✖ | ✔ (comment only) | ✖ |
| Mark first check passed | ✔ | ✔ | ✔ | A | ✖ | ✖ | ✖ |
| Request changes | ✔ | ✔ | ✔ | A | ✖ | ✖ | ✖ |
| **Content approval / revoke approval** | ✔ | ◐ canApprove | ✖ | ✖ | ✖ | ✖ | ✖ |
| Edit packaging | ✔ | ✔ | ✔ | ✖ | ✖ | ✔ (scope packaging:write) | ✖ |
| Propose schedule | ✔ | ✔ | ✔ | ✖ | ✖ | ✔ (proposal only) | ✖ |
| **Publish confirmation / schedule confirmation** | ✔ | ◐ canPublish | ✖ | ✖ | ✖ | ✖ | ✖ |
| Cancel a scheduled post | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Mark manual post as posted (with URL) | ✔ | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ |
| Download approved file for manual posting | ✔ | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ |
| Link/unlink imported native posts | ✔ | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ |
| Manage assets / sounds (license required) | ✔ | ✔ | ✔ | ✖ | ✖ | ✔ (upload, scope assets:write) | ✖ |
| Manage platform connections (OAuth) | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Manage team, roles, approval flags | ✔ | ◐ (not Owner, cannot grant flags) | ✖ | ✖ | ✖ | ✖ | ✖ |
| Create/revoke agent API keys, node tokens | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| View audit log | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Change global settings | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ |

Rules:
- Only the Owner can grant or remove `canApprove` / `canPublish`. Granting requires the Owner to re-authenticate (recent login within 15 minutes) and is written to the audit log.
- An API key can never hold a human role. Requests authenticated with an API key are rejected with 403 on any approval, publish, confirmation, deletion, user, key or connection endpoint, regardless of scopes.
- Ownership transfer: the Owner can transfer ownership to another active user; requires re-authentication and confirmation by typing "TRANSFER".

---

## 3. Screens and views

### 3.0 Global layout

- **Left sidebar** (collapsible; bottom tab bar on mobile): Overview, Calendar, Ideas, Production (Scripts & Specs, Render Queue), Review, Publishing, Posted, Analytics, Libraries (Assets, Sounds), Pages, Connections, Team, Audit Log, Settings.
- **Top bar**: global search (videos, ideas, pages, post URLs), page filter, notification bell with unread count, language toggle (EN | বাংলা), theme toggle, user menu.
- **Global behaviors**: every list has loading skeletons, an empty state with a helpful action, and an error state with "Retry". All times are stored in UTC and displayed in the user's timezone (default Europe/Budapest) with the zone label, e.g. "5 Jan 2027, 19:00 (Budapest)".
- **Status badges** use one color per status group (section 4.4) plus an icon and text (never color alone).
- **Deep links**: every video has URL `/videos/{videoCode}`; every post `/posts/{id}`.

### 3.1 Login / authentication

- Invite-only. Sign-in with email magic link or Google. Unknown emails see: "This email is not invited. Ask the owner for an invite."
- Fields: email; buttons "Send magic link", "Continue with Google".
- After login, redirect to Overview (or the originally requested URL).
- Session: 30 days sliding, httpOnly secure cookies. Sensitive actions (approval, publish confirmation, granting flags, key creation, connection changes) require the session to be younger than 15 minutes or re-authentication.
- States: invalid/expired link ("This link has expired. Request a new one."), disabled user ("Your access has been disabled."), rate-limited ("Too many attempts. Try again in a few minutes.").
- Optional (Phase 3): TOTP two-factor for Owner and Admin.

### 3.2 Overview (home)

Purpose: what needs attention now.

Widgets:
1. **Needs your approval**: count and list of videos in `IN_REVIEW` waiting for the Owner; each row: thumbnail/cover, page, title, version, waiting since, QC result. Click → Review screen.
2. **Ready to publish**: videos with valid content approval and packaging complete, not yet confirmed for publishing.
3. **Today's queue**: everything planned for today (Budapest date): renders due, reviews due, scheduled posts (time, platform, page), manual TikTok posts due. Each with status and action button.
4. **Overdue / at risk**: videos whose planned publish date is within 2 days and are not approved; failed renders; failed posts; approvals invalidated by file change.
5. **Render node health**: laptop card (online/stale/offline based on heartbeat age, last heartbeat time, current job, queue length, disk free if reported, last error); GitHub Actions card (last run, result, jobs running). Thresholds configurable (default: stale > 2 h, offline > 12 h = fallback threshold).
6. **KPIs** (last 7 and 30 days, from real data only): videos posted, videos in production by stage, approval turnaround (median hours from review-ready to decision), posts per page vs planned cadence, platform views/engagement **only when synced**; otherwise "No data synced yet".
7. **Connections health**: YouTube/Meta token status (valid, expiring in < 7 days, expired, error), GitHub sync last success.
8. **Recent activity**: last 20 audit events.

Filters: page, date range. Empty state for a fresh install: checklist "Create your first page → Connect GitHub → Add render node → Invite team".

### 3.3 Pages / channels management

**Pages list**: table/cards with name, slug, niche, status (active/paused/archived), cadence summary, platforms enabled, next planned post, videos in production, assigned agent, handle-availability note.

**Create/edit page** fields:
- Name (required), Bengali name (optional), slug (auto from name, editable, unique, `[a-z0-9-]`).
- Niche description, core emotion, target audience.
- Character/style notes (free text), accent color (hex, optional; default none — brand is black/white).
- **Cadence**: mode `EVERY_N_DAYS` (interval days, e.g. 10), `TIMES_PER_WEEK` (count + weekdays), or `CUSTOM` (manual calendar only). Anchor date. Default publish time (default 19:00) and timezone (default Europe/Budapest).
- Platforms enabled: checkboxes YouTube Shorts, Facebook Reels, Instagram Reels, TikTok.
- Platform accounts: per platform handle/URL, linked connection (Phase 2), "handle verified available?" yes/no/unknown (default unknown).
- Default language of on-screen text and packaging (bn or en); allow variants.
- Assigned agent (text, e.g. "Love Story"), assigned editor(s).
- Production lead times (defaults from master plan): storyboard due 5 days before publish, render due 3 days before, review due 2 days before. Used for "at risk" warnings.
- Status: active / paused / archived. Archiving hides from calendars but keeps history.

Actions: create, edit, pause, archive, generate planned calendar slots for the next N weeks from cadence (creates `PLANNED` slots without videos), open page calendar.

Empty: "No pages yet. Create a page to start planning." Error: validation messages inline.

### 3.4 Calendars

**Global calendar** (`/calendar`): month, week and list views; all pages; color per page (legend); each item shows page, story title, status badge, planned time, platform icons with per-platform post status.

**Per-page calendar** (`/pages/{slug}/calendar`): same component filtered to one page, plus cadence overlay (shows expected slots from cadence; empty expected slots shown as dashed "Planned slot").

Features:
- **Drag to reschedule** a video/slot to another date (and time in week view). On drop: confirmation popover with old → new date/time, option "shift later items of this page by the same number of days" (used when the whole calendar slips), and a warning if the new date breaks the page cadence spacing or collides with another video of the same page on the same day. Rescheduling a video that has confirmed scheduled posts asks whether to move those posts too (moving a scheduled platform post requires re-confirmation by a publisher if the platform schedule changes).
- Keyboard alternative to drag: select item → "Move to date…" dialog.
- Filters: pages (multi), status, platform, assignee, language variant.
- Click item → side panel with video summary and quick actions.
- Mobile: list/agenda view by default; drag disabled, use "Move to date…".
- Export current view as CSV.

### 3.5 Ideas board

- Kanban columns: `NEW`, `SHORTLISTED`, `ASSIGNED` (assigned to a page + calendar slot), `IN_PRODUCTION`, `REJECTED`, `ARCHIVED`. List view toggle.
- Idea card fields: title (en), title (bn, optional), page (optional until assigned), niche tags, one-line story, twist/ending, emotional beat, source (agent name / human), duplicate warning.
- **Duplicate check**: on create/edit, compare title + summary against all ideas and videos across pages (normalized text similarity); show "Possible duplicate of '<title>' on <page>" — stories must be original and not reused across pages.
- Actions: create, edit, shortlist, reject (reason required), assign to page and slot (creates a Video in `IDEA_APPROVED` or links to slot), comment.
- Filters: page, status, source, tag, search.
- Empty: "No ideas yet. Add one or let an agent submit ideas through the API."

### 3.6 Scripts / beat sheets and scene-spec editor

**Video detail page** (`/videos/{videoCode}`) with tabs: Overview, Beat sheet, Scene spec, Renders, Review, Packaging, Publishing, Activity.

Header: video code (e.g. `MW-2027-003`), page, story title, language variant, status, planned publish date, current spec version, current render + hash (short), approval state.

**Beat sheet tab**:
- Fields: hook (0–3 s), setup, struggle, turn, loop ending, emotional arc, spotlight text lines (list, each 2–5 words, language), sound plan (free text), notes.
- Versioned: every save creates a new version; version history with diff view; comments per version.
- Actions: save draft, submit for review, request changes, mark beat sheet approved (Owner/Admin/Editor may mark a beat sheet as OK — this is **not** a content approval of a video file).

**Scene-spec tab (editor)**:
- Split view: JSON editor (CodeMirror with JSON syntax, line numbers) on the left; validation panel and preview on the right.
- **Validation** against the JSON Schema in section 7 plus semantic rules (shot order, continuity, duration, max 2 actors, asset references exist in libraries, audio license present). Errors show line/path and message; warnings separately. "Validate" button and validate-on-save.
- **Preview**: a lightweight in-browser storyboard: timeline of shots with start/end, beat label, actors, spotlight text and SFX markers; clicking a shot shows its details. Optional (Phase 3): embedded Remotion Player if the template is available as a package. Not required for MVP.
- Versions: each save = new spec version (`v1, v2, …`), immutable once rendered; diff between versions (JSON diff); "restore this version" creates a new version with old content.
- If a new spec version is created after approval, the video returns to production and any approval is invalidated (section 4.5).
- Actions: save, validate, queue render (only if valid), download JSON, upload JSON file.
- Shows repo sync state: commit SHA if synced to GitHub, "not synced" otherwise.

### 3.7 Render queue and render nodes

**Render queue** (`/renders`): table of render jobs: video, spec version, priority, status (QUEUED, CLAIMED, RENDERING, MIXING, UPLOADING, SUCCEEDED, FAILED, CANCELLED, TIMED_OUT), assigned node, attempts, queued at, started, finished, duration, output hash.

Actions: queue render, retry (creates new attempt), cancel queued job, change priority, reassign to Actions, open logs.

**Job detail**: timeline of events, log output (text, downloadable), QC report (duration, resolution, fps, codecs, audio present, loudness if reported, file size, SHA-256), output files (final.mp4, cover.png, preview), node info, error message.

**Render nodes** (`/renders/nodes`):
- Laptop node: name, status (online / stale / offline), last heartbeat (time + age), agent version, OS, current job, free disk, last error, heartbeat history (sparkline for 7 days).
- GitHub Actions node: last workflow run, status, link to run.
- Actions: create node (generates token shown once), rotate token, disable node, "Force fallback to Actions" for a job, configure fallback threshold (default 12 h without heartbeat) and job timeout (default 3 h in CLAIMED/RENDERING without progress).

Fallback logic (server job every 15 min): if a job is QUEUED and no laptop heartbeat for ≥ threshold, or the laptop reported FAILED for it, or the job exceeded timeout → dispatch to GitHub Actions (section 8.6). If both laptop and Actions produce outputs for the same spec version, keep both renders; if hashes are identical mark duplicates, if different flag "Outputs differ" for review. The reviewer chooses which render is the candidate.

### 3.8 Review queue

**Queue list** (`/review`): videos in `IN_REVIEW` or `CHANGES_REQUESTED`, sorted by planned publish date; columns: cover, page, title, version, render node, QC status, first check status, waiting time, open comments count. Filters: page, first-check status, QC warnings.

**Review screen** (`/review/{videoCode}`):
- **Video player**: 9:16 player, play/pause, frame step (←/→ keys), playback speed, loop toggle, mute toggle, time display with milliseconds and frame number. Optional overlay toggles showing platform safe-area guides (important content within x 120–900, y 320–1450 px on a 1080×1920 canvas) and platform UI mock overlays (right-side buttons, bottom caption area).
- **Version switcher**: compare renders/spec versions side by side or toggle.
- **File facts panel**: file name, size, duration, resolution, fps, codecs, **SHA-256 (full, copy button)**, render node, spec version + spec hash, QC report with pass/warn/fail items, audio assets used with license status.
- **Timestamped comments**: add comment at current time (button or "C" key); comments listed with timecode, click to seek; resolve/unresolve; replies. Comments can also target the whole video.
- **Checklist** (from master plan review step): style matches guide; story understandable without sound; all audio licensed; safe areas respected; loop ending matches first frame; cover OK; packaging draft OK. Each item pass/fail/na with note.
- **First check** button (Editor/Reviewer): marks pre-review done.
- **Decision buttons**:
  - "Approve this version" (Owner, or Admin with canApprove): opens dialog showing the full SHA-256, version, and a checkbox "I watched this version and approve this exact file." Optional note. Records approval with hash.
  - "Request changes": required comment; video → `CHANGES_REQUESTED`.
  - "Reject": reason required; video → `REJECTED` (can be restored).
- If the file hash no longer matches the render record (e.g. storage object replaced), show a red banner and disable Approve.
- Approval history list: who, when, decision, hash, note, invalidated? why?
- Empty queue: "Nothing to review right now."

### 3.9 Packaging editor (per platform)

For each video, tabs per enabled platform: YouTube Shorts, Facebook Reels, Instagram Reels, TikTok.

Common fields: cover image (choose rendered cover, upload, or pick frame), first comment text, internal notes, language.

| Platform | Fields | Limits enforced (source) |
|---|---|---|
| YouTube Shorts | Title (required), description, tags (list), category (default "Film & Animation" 1 or "People & Blogs" 22), made for kids (default No), privacy for upload (private until publish time), scheduled publish time, notify subscribers (default true), thumbnail | Title ≤ 100 chars, no `<` `>`; description ≤ 5,000 chars, no `<` `>`; tags total ≤ 500 chars (YouTube video resource). Custom thumbnail via API needs a verified channel — show note. |
| Facebook Reels | Title (optional), description (supports hashtags), cover | Description limit not verified — configurable, default 2,200 with warning. |
| Instagram Reels | Caption (caption + hashtags), cover (`cover_url` or `thumb_offset`), share to feed (default true) | Caption ≤ 2,200 chars, ≤ 30 hashtags, ≤ 20 @mentions (IG media reference). |
| TikTok | Caption (caption + hashtags), cover note | Limit configurable; default 2,200; not verified in this spec. |

Features: live character/hashtag counters; warnings for copyrighted-music mentions; hashtag suggestions from page defaults; copy buttons; "Generate from page template"; version history; status per platform: DRAFT, READY, (locked when publish confirmed). Packaging edits after publish confirmation cancel that confirmation (section 4.5). Agents may write drafts only.

Preview: mock-up of how title/caption appears per platform.

### 3.10 Publishing and scheduling

**Publishing board** (`/publishing`): columns/tabs: Ready to confirm, Scheduled, Publishing, Failed, Manual pending (TikTok / manual mode), Published.

**Publish screen per video**:
- Shows approval card: approved by, time, approved SHA-256, current file SHA-256, match ✔/✖.
- Per platform row: account, packaging status, method (API / Manual), planned time, platform limits usage (e.g. "FB Reels API posts in last 24 h: 2 / 30"), connection health.
- **"Confirm publish"** button (Owner or Admin with canPublish): dialog lists platforms, times (publish now or schedule), file hash, and requires ticking "I confirm publishing this exact approved video to the selected platforms." Then server re-checks hash and creates publish confirmations and post records.
- Scheduled posts: list with countdown; cancel; reschedule (requires new confirmation).
- **Manual posting helper** (TikTok always; any platform when method = manual or API failed): shows download button for the approved file (signed URL, short-lived), cover download, copy buttons for title, caption, hashtags, full caption with hashtags, first comment; link to open TikTok/Studio/Business Suite upload page; then **"Mark as posted"** form: platform URL (required, validated against platform domain), posted time, note. Server checks approval validity before allowing "mark as posted"; if invalid, block and explain.
- Failure handling: show platform error, "Retry" (re-checks hash and confirmation), "Switch to manual".
- Posts imported from native apps appear with badge "Posted natively" and can be linked to a video.

### 3.11 Posted library

- Grid/table of all published posts (API and native), across pages and platforms.
- Columns: thumbnail, page, video title, platform, account, posted at, URL, source (dashboard API / manual / native import), latest metrics (or "Unavailable"), linked video.
- Filters: page, platform, date range, source, language, search.
- Actions: open URL, link/unlink to video, add note, view analytics.
- Unlinked native posts queue: "Imported posts not linked to a video" with suggested matches (by title similarity and date).

### 3.12 Analytics

- **Per video**: metrics per platform over time (views, likes, comments, shares, saves, average watch time where available), table of weekly snapshots.
- **Per page**: totals and trends per platform, posting cadence actual vs planned, top videos.
- **Per platform**: totals across pages.
- **Weekly report** view: generated every Monday (Budapest) snapshot; export CSV; agents can read via API.
- Rules: show metric source and "as of" timestamp; missing metric = "Unavailable"; never interpolate missing values silently (chart gaps allowed). Platform metric definitions differ (e.g. IG "views" vs FB plays) — label each metric with its platform name.
- Manual metric entry (Phase 1): allow Owner/Editor to enter numbers copied from Studio/Business Suite, stored with source `MANUAL`.

### 3.13 Asset library

- Types: character SVG (poses/expressions), props, backgrounds, fonts, covers, other.
- Fields: name, key (asset id used in specs, unique), type, page scope (global or page), file, preview, version, tags, **license** (required: type, source URL, author, notes), uploaded by, used-in count.
- Actions: upload, new version, deprecate (cannot delete if used by a spec), download.
- Spec validation checks that referenced asset keys exist and are not deprecated (deprecated = warning).

### 3.14 Sound library

- Types: tone/music bed, SFX, ambience.
- Fields: name, key, type, duration, file, preview player, **license (required)**: license type (ORIGINAL, CC0, YOUTUBE_AUDIO_LIBRARY, PIXABAY, FREESOUND_CC0, OTHER_ROYALTY_FREE), source URL (required unless ORIGINAL), author, attribution required (yes/no), attribution text, proof file (optional screenshot/receipt), notes.
- A sound without license info cannot be saved. Specs referencing sounds with missing/unknown license fail validation.
- Flag "copyright risk" manually; flagged sounds block render queueing.

### 3.15 Connections

Cards for **GitHub**, **YouTube**, **Meta (Facebook + Instagram)**, optional **Telegram** (notifications), **Email** provider status.

- GitHub: repo owner/name, branch, installation/token status, last sync time and result, "Sync now", webhook status.
- YouTube: list of connected channels (one per page), channel title/id, scopes granted, token status, quota note, connect/reconnect/disconnect.
- Meta: connected Facebook user, list of Pages with linked Instagram professional accounts, mapping each to a dashboard page, token expiry, permissions granted (show missing permissions), reconnect/disconnect.
- TikTok: no connection; info card "TikTok is posted manually."
- Errors: show last error message and time.

### 3.16 Team management

- Members table: name, email, role, approval flags, assigned pages, status (invited/active/disabled), last login.
- Invite by email with role; resend; revoke invite; change role; disable.
- Agent API keys: name, agent label, scopes, allowed pages, created, last used, expires, revoked; create (secret shown once), rotate, revoke.
- Node tokens: listed here or under render nodes.

### 3.17 Audit log

- Immutable, append-only list: time, actor (user/agent/node/system), action, entity type + id, page, summary, before/after diff (JSON), IP, user agent, request id.
- Filters: actor, action type, entity, page, date range. Export CSV (Owner/Admin).
- Must record: every approval, revocation, invalidation, publish confirmation, publish attempt and result, manual mark-as-posted, role/flag changes, key/token changes, connection changes, deletions, settings changes, login events.

### 3.18 Settings

- General: workspace name, default timezone (Europe/Budapest), default language, default publish time.
- Workflow: fallback heartbeat threshold (12 h), render job timeout (3 h), lead times, whether first check is required before approval (default no), whether Admin approval flags are allowed.
- Publishing: enable API publishing per platform (default off until Phase 2 verified), default upload privacy, safety buffer for platform rate limits.
- Notifications: per-event channel preferences (section 11).
- Storage: retention of old renders (default keep all).
- Repo sync: paths, enable write-back of specs to repo.

### 3.19 Notifications center

- Bell dropdown + full page list: unread/read, type, link to entity, time. "Mark all read". Preferences link.

---


## 4. Status state machine

### 4.1 Video status (production lifecycle)

```mermaid
stateDiagram-v2
  [*] --> PLANNED
  PLANNED --> IDEA
  IDEA --> SCRIPT
  SCRIPT --> SPEC_READY
  SPEC_READY --> RENDER_QUEUED
  RENDER_QUEUED --> RENDERING
  RENDERING --> RENDERED
  RENDERING --> RENDER_FAILED
  RENDER_FAILED --> RENDER_QUEUED
  RENDERED --> IN_REVIEW
  RENDERED --> RENDER_FAILED: QC failed
  IN_REVIEW --> CHANGES_REQUESTED
  CHANGES_REQUESTED --> SCRIPT
  CHANGES_REQUESTED --> SPEC_READY
  IN_REVIEW --> APPROVED: content approval (hash)
  IN_REVIEW --> REJECTED
  APPROVED --> PACKAGED
  PACKAGED --> PUBLISH_CONFIRMED: human publish confirmation
  PUBLISH_CONFIRMED --> SCHEDULED
  PUBLISH_CONFIRMED --> PUBLISHING
  SCHEDULED --> PUBLISHING
  PUBLISHING --> POSTED
  PUBLISHING --> PARTIALLY_POSTED
  PUBLISHING --> PUBLISH_FAILED
  PUBLISH_FAILED --> PUBLISHING: retry
  PARTIALLY_POSTED --> POSTED
  APPROVED --> IN_REVIEW: file/spec changed (approval invalidated)
  PACKAGED --> IN_REVIEW: file/spec changed
  PUBLISH_CONFIRMED --> IN_REVIEW: file/spec changed
  SCHEDULED --> IN_REVIEW: file/spec changed
  REJECTED --> SCRIPT: restore
  POSTED --> ARCHIVED
```

Status meanings:

| Status | Meaning |
|---|---|
| PLANNED | Calendar slot exists; story may be undecided. |
| IDEA | Idea chosen for this slot. |
| SCRIPT | Beat sheet in progress. |
| SPEC_READY | A scene spec version exists and passes validation. |
| RENDER_QUEUED | Render job queued. |
| RENDERING | A node claimed/started the job. |
| RENDER_FAILED | All attempts failed or QC failed; needs retry or fix. |
| RENDERED | At least one successful render with QC passed or warnings. |
| IN_REVIEW | Waiting for Tanvir's review. |
| CHANGES_REQUESTED | Reviewer asked for changes. |
| APPROVED | Content approval recorded for the current render's SHA-256. |
| PACKAGED | Packaging complete (READY) for all enabled platforms. |
| PUBLISH_CONFIRMED | Human confirmed publishing (publish now). |
| SCHEDULED | Human confirmed publishing at a future time. |
| PUBLISHING | At least one platform post in progress. |
| PARTIALLY_POSTED | Some but not all enabled platforms posted. |
| POSTED | All enabled platforms posted (API, manual or native import). |
| PUBLISH_FAILED | A platform post failed. |
| REJECTED | Dropped. |
| ON_HOLD | Paused from any pre-publish status; remembers previous status. |
| ARCHIVED | Finished and archived. |

### 4.2 Allowed transitions and who may trigger them

| From | To | Triggered by | Conditions |
|---|---|---|---|
| — | PLANNED | Owner, Admin, Editor, System (cadence generator) | Page active |
| PLANNED | IDEA | Owner, Admin, Editor, Agent (ideas:write) | Idea linked |
| IDEA | SCRIPT | Owner, Admin, Editor, Agent | — |
| SCRIPT | SPEC_READY | Owner, Admin, Editor, Agent (specs:write), System (repo sync) | Latest spec passes validation |
| SPEC_READY | RENDER_QUEUED | Owner, Admin, Editor, Agent (renders:request) | Spec valid; referenced sounds licensed |
| RENDER_QUEUED | RENDERING | Node, System | Job claimed |
| RENDERING | RENDERED | Node (result upload), System (Actions result), Owner/Editor (manual upload) | Output stored, SHA-256 computed by server, QC not failed |
| RENDERING | RENDER_FAILED | Node, System (timeout) | — |
| RENDERED | RENDER_FAILED | System | QC failed |
| RENDER_FAILED | RENDER_QUEUED | Owner, Admin, Editor, Agent (renders:request) | — |
| RENDERED | IN_REVIEW | Owner, Admin, Editor, Agent (status:write), System (auto when QC done) | Candidate render chosen |
| IN_REVIEW | CHANGES_REQUESTED | Owner, Admin, Editor, Reviewer | Comment required |
| CHANGES_REQUESTED | SCRIPT / SPEC_READY | Owner, Admin, Editor, Agent | New beat sheet/spec version |
| IN_REVIEW | APPROVED | **Owner, Admin with canApprove only** | Hash of stored file recomputed = render hash; QC not failed; no unresolved blocking comments |
| IN_REVIEW | REJECTED | Owner, Admin | Reason required |
| APPROVED | PACKAGED | System | Packaging READY for every enabled platform |
| PACKAGED | APPROVED | System | Packaging edited back to draft |
| PACKAGED | PUBLISH_CONFIRMED / SCHEDULED | **Owner, Admin with canPublish only** | Explicit confirmation; hash re-check passes; approval valid |
| PUBLISH_CONFIRMED / SCHEDULED | PUBLISHING | System (job) / publisher clicking "Publish now" | Hash re-check passes immediately before sending; confirmation valid |
| PUBLISHING | POSTED / PARTIALLY_POSTED / PUBLISH_FAILED | System, or human "Mark as posted" for manual platforms | — |
| PARTIALLY_POSTED | POSTED | System / human mark | All enabled platforms posted |
| PUBLISH_FAILED | PUBLISHING | Owner, Admin, Editor (retry) | Confirmation still valid; hash re-check |
| APPROVED, PACKAGED, PUBLISH_CONFIRMED, SCHEDULED, PUBLISH_FAILED | IN_REVIEW | System | Current render file or spec changed → approval invalidated |
| PUBLISH_CONFIRMED, SCHEDULED | PACKAGED | System | Packaging changed after confirmation → confirmation cancelled (approval stays) |
| SCHEDULED | PACKAGED | Owner, Admin (cancel schedule) | Cancels platform-side schedule where possible |
| REJECTED | SCRIPT | Owner, Admin | Restore |
| any pre-publish | ON_HOLD | Owner, Admin, Editor | Stores previous status; scheduled posts paused |
| ON_HOLD | previous | Owner, Admin, Editor | — |
| POSTED | ARCHIVED | Owner, Admin | — |

Agents may only request transitions marked for Agent above. Any other target status requested by an agent returns 403 `AGENT_FORBIDDEN_TRANSITION`.

### 4.3 Platform post status (per video × platform)

`NOT_PLANNED → READY → CONFIRMED → SCHEDULED → UPLOADING → PROCESSING → PUBLISHED`
Side states: `MANUAL_PENDING` (method manual; waiting for human to post and mark), `FAILED`, `CANCELLED`, `IMPORTED_NATIVE` (found by sync and linked), `REMOVED_ON_PLATFORM` (sync no longer finds it).

Video status is derived: all enabled platform posts PUBLISHED/IMPORTED_NATIVE → POSTED; some → PARTIALLY_POSTED.

### 4.4 Coarse status mapping (master plan labels)

| Master plan label (bn) | English | Detailed statuses |
|---|---|---|
| পরিকল্পিত | Planned | PLANNED, IDEA |
| স্ক্রিপ্ট | Script | SCRIPT, SPEC_READY |
| রেন্ডার | Render | RENDER_QUEUED, RENDERING, RENDER_FAILED, RENDERED |
| রিভিউ | Review | IN_REVIEW, CHANGES_REQUESTED |
| অনুমোদিত | Approved | APPROVED, PACKAGED, PUBLISH_CONFIRMED, SCHEDULED, PUBLISHING, PUBLISH_FAILED |
| পোস্ট করা | Posted | PARTIALLY_POSTED, POSTED, ARCHIVED |

### 4.5 Approval and invalidation rules

1. A **content approval** stores: render id, the SHA-256 computed by the server from the stored file at approval time, approver, time, note.
2. An approval is **valid** only if: not revoked, not invalidated, and the current candidate render is the approved render, and recomputing SHA-256 of the stored file equals the approved hash.
3. Approval is **invalidated** automatically when: a new spec version is created for the video; a new render becomes the candidate; the stored file's hash differs; the candidate render is replaced by manual upload. The video returns to IN_REVIEW; pending confirmations and scheduled posts are cancelled; notifications are sent.
4. A **publish confirmation** stores: video, approval id, approved hash, platforms, times, confirming user, time. It is valid only while its approval is valid and packaging for the confirmed platforms has not changed since confirmation.
5. Immediately before any upload to a platform (including scheduled jobs firing), the server recomputes the file hash and checks confirmation validity. Mismatch → post status FAILED with reason `APPROVAL_INVALID`, nothing is sent.
6. Silence is never approval. No job, webhook, agent or import can create an approval or confirmation.
7. Native posts imported by sync do not create approvals; they are records of what already happened. If an imported native post is linked to a video without valid approval, flag it "Posted without dashboard approval" for the Owner.

---


## 5. Data model (Prisma schema)

Conventions: ids are `cuid()`; all timestamps `DateTime` in UTC; soft delete via `archivedAt` where noted; money not used. Use Prisma migrations. Enable Postgres RLS only if using Supabase client access; the app accesses DB only through the server with Prisma, and authorization is enforced in server code (section 10).

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ---------- Enums ----------

enum Role {
  OWNER
  ADMIN
  EDITOR
  REVIEWER
  VIEWER
}

enum UserStatus {
  INVITED
  ACTIVE
  DISABLED
}

enum Locale {
  en
  bn
}

enum Platform {
  YOUTUBE_SHORTS
  FACEBOOK_REELS
  INSTAGRAM_REELS
  TIKTOK
}

enum PageStatus {
  ACTIVE
  PAUSED
  ARCHIVED
}

enum CadenceMode {
  EVERY_N_DAYS
  TIMES_PER_WEEK
  CUSTOM
}

enum HandleCheck {
  UNKNOWN
  AVAILABLE
  TAKEN
}

enum IdeaStatus {
  NEW
  SHORTLISTED
  ASSIGNED
  IN_PRODUCTION
  REJECTED
  ARCHIVED
}

enum VideoStatus {
  PLANNED
  IDEA
  SCRIPT
  SPEC_READY
  RENDER_QUEUED
  RENDERING
  RENDER_FAILED
  RENDERED
  IN_REVIEW
  CHANGES_REQUESTED
  APPROVED
  PACKAGED
  PUBLISH_CONFIRMED
  SCHEDULED
  PUBLISHING
  PARTIALLY_POSTED
  POSTED
  PUBLISH_FAILED
  REJECTED
  ON_HOLD
  ARCHIVED
}

enum ActorType {
  USER
  AGENT
  NODE
  SYSTEM
}

enum SpecSource {
  DASHBOARD
  REPO
  AGENT_API
  UPLOAD
}

enum RenderJobStatus {
  QUEUED
  CLAIMED
  RENDERING
  MIXING
  UPLOADING
  SUCCEEDED
  FAILED
  CANCELLED
  TIMED_OUT
}

enum NodeKind {
  LAPTOP
  GITHUB_ACTIONS
  MANUAL_UPLOAD
}

enum NodeHealth {
  ONLINE
  STALE
  OFFLINE
  DISABLED
}

enum QcStatus {
  PENDING
  PASSED
  WARNINGS
  FAILED
}

enum ReviewDecision {
  APPROVED
  CHANGES_REQUESTED
  REJECTED
  REVOKED
}

enum PackagingStatus {
  DRAFT
  READY
}

enum PublishMethod {
  API
  MANUAL
}

enum PostStatus {
  NOT_PLANNED
  READY
  CONFIRMED
  SCHEDULED
  MANUAL_PENDING
  UPLOADING
  PROCESSING
  PUBLISHED
  FAILED
  CANCELLED
  IMPORTED_NATIVE
  REMOVED_ON_PLATFORM
}

enum PostSource {
  DASHBOARD_API
  MANUAL_MARKED
  NATIVE_IMPORT
}

enum MetricSource {
  YOUTUBE_DATA_API
  YOUTUBE_ANALYTICS_API
  FACEBOOK_INSIGHTS
  INSTAGRAM_INSIGHTS
  MANUAL
}

enum AssetType {
  CHARACTER
  PROP
  BACKGROUND
  FONT
  COVER
  OTHER
}

enum SoundType {
  TONE
  SFX
  AMBIENCE
}

enum LicenseType {
  ORIGINAL
  CC0
  YOUTUBE_AUDIO_LIBRARY
  PIXABAY
  FREESOUND_CC0
  OTHER_ROYALTY_FREE
  UNKNOWN
}

enum ConnectionProvider {
  GITHUB
  GOOGLE_YOUTUBE
  META
  TELEGRAM
}

enum ConnectionStatus {
  CONNECTED
  EXPIRING
  EXPIRED
  ERROR
  DISCONNECTED
}

enum NotificationChannel {
  IN_APP
  EMAIL
  TELEGRAM
}

// ---------- Users, auth, keys ----------

model User {
  id              String     @id @default(cuid())
  email           String     @unique
  name            String?
  image           String?
  role            Role       @default(VIEWER)
  status          UserStatus @default(INVITED)
  canApprove      Boolean    @default(false) // only meaningful for ADMIN; OWNER always can
  canPublish      Boolean    @default(false)
  locale          Locale     @default(en)
  timezone        String     @default("Europe/Budapest")
  theme           String     @default("dark")
  lastLoginAt     DateTime?
  lastAuthAt      DateTime?  // last full authentication, for re-auth checks
  createdAt       DateTime   @default(now())
  updatedAt       DateTime   @updatedAt

  pageAccess      PageMember[]
  invitesSent     Invite[]     @relation("InvitedBy")
  comments        Comment[]
  notifications   Notification[]
  prefs           NotificationPreference[]

  @@index([role])
}

// Auth.js adapter tables (Account, Session, VerificationToken) — include standard Auth.js Prisma schema.

model Invite {
  id          String   @id @default(cuid())
  email       String
  role        Role
  pageIds     String[]
  tokenHash   String   @unique
  invitedById String
  invitedBy   User     @relation("InvitedBy", fields: [invitedById], references: [id])
  expiresAt   DateTime
  acceptedAt  DateTime?
  revokedAt   DateTime?
  createdAt   DateTime @default(now())

  @@index([email])
}

model ApiKey {
  id           String    @id @default(cuid())
  name         String
  agentLabel   String    // e.g. "Love Story"
  prefix       String    @unique // first 8 chars, for display and lookup
  keyHash      String    // SHA-256 of secret; secret never stored
  scopes       String[]  // e.g. ["ideas:read","ideas:write","specs:write","packaging:write","status:write","renders:request","assets:write","analytics:read"]
  pageIds      String[]  // empty = all pages
  createdById  String
  lastUsedAt   DateTime?
  expiresAt    DateTime?
  revokedAt    DateTime?
  createdAt    DateTime  @default(now())
}

model RenderNode {
  id              String     @id @default(cuid())
  name            String     @unique
  kind            NodeKind
  tokenPrefix     String?    @unique
  tokenHash       String?
  health          NodeHealth @default(OFFLINE)
  lastHeartbeatAt DateTime?
  agentVersion    String?
  osInfo          String?
  freeDiskMb      Int?
  currentJobId    String?
  lastError       String?
  disabledAt      DateTime?
  createdAt       DateTime   @default(now())

  jobs            RenderJob[]
  heartbeats      Heartbeat[]
  renders         Render[]
}

model Heartbeat {
  id         String     @id @default(cuid())
  nodeId     String
  node       RenderNode @relation(fields: [nodeId], references: [id])
  receivedAt DateTime   @default(now())
  payload    Json

  @@index([nodeId, receivedAt])
}

// ---------- Pages and accounts ----------

model Page {
  id                 String      @id @default(cuid())
  slug               String      @unique
  name               String
  nameBn             String?
  niche              String
  emotion            String?
  audience           String?
  styleNotes         String?
  accentColor        String?
  status             PageStatus  @default(ACTIVE)
  cadenceMode        CadenceMode @default(EVERY_N_DAYS)
  cadenceIntervalDays Int?       @default(10)
  cadencePerWeek     Int?
  cadenceWeekdays    Int[]       // 0=Sunday..6=Saturday
  cadenceAnchorDate  DateTime?
  defaultPublishTime String      @default("19:00") // local time HH:mm
  timezone           String      @default("Europe/Budapest")
  defaultLanguage    Locale      @default(bn)
  platforms          Platform[]
  assignedAgent      String?
  leadStoryboardDays Int         @default(5)
  leadRenderDays     Int         @default(3)
  leadReviewDays     Int         @default(2)
  defaultHashtags    Json?       // { "YOUTUBE_SHORTS": ["#Shorts"], ... }
  createdAt          DateTime    @default(now())
  updatedAt          DateTime    @updatedAt
  archivedAt         DateTime?

  accounts           PlatformAccount[]
  members            PageMember[]
  ideas              Idea[]
  videos             Video[]
  slots              CalendarSlot[]

  @@index([status])
}

model PageMember {
  pageId String
  userId String
  page   Page   @relation(fields: [pageId], references: [id])
  user   User   @relation(fields: [userId], references: [id])

  @@id([pageId, userId])
}

model PlatformAccount {
  id             String          @id @default(cuid())
  pageId         String
  page           Page            @relation(fields: [pageId], references: [id])
  platform       Platform
  handle         String?
  profileUrl     String?
  externalId     String?         // YT channel id / FB page id / IG user id
  displayName    String?
  handleCheck    HandleCheck     @default(UNKNOWN)
  connectionId   String?
  connection     Connection?     @relation(fields: [connectionId], references: [id])
  tokenId        String?         // PlatformToken used for this account (e.g. Page token)
  apiEnabled     Boolean         @default(false)
  lastSyncAt     DateTime?
  createdAt      DateTime        @default(now())

  posts          PlatformPost[]

  @@unique([pageId, platform])
  @@index([platform, externalId])
}

// ---------- Ideas, calendar, videos ----------

model Idea {
  id            String     @id @default(cuid())
  pageId        String?
  page          Page?      @relation(fields: [pageId], references: [id])
  title         String
  titleBn       String?
  summary       String
  twist         String?
  emotion       String?
  tags          String[]
  status        IdeaStatus @default(NEW)
  rejectReason  String?
  source        String?    // "Love Story", "Tanvir", ...
  createdByType ActorType
  createdById   String?
  duplicateOfId String?
  createdAt     DateTime   @default(now())
  updatedAt     DateTime   @updatedAt

  videos        Video[]

  @@index([pageId, status])
}

model CalendarSlot {
  id          String   @id @default(cuid())
  pageId      String
  page        Page     @relation(fields: [pageId], references: [id])
  plannedAt   DateTime
  videoId     String?  @unique
  video       Video?   @relation(fields: [videoId], references: [id])
  note        String?
  generatedBy String   @default("manual") // manual | cadence
  createdAt   DateTime @default(now())

  @@index([pageId, plannedAt])
  @@index([plannedAt])
}

model Video {
  id                 String       @id @default(cuid())
  code               String       @unique // e.g. MW-2027-003
  pageId             String
  page               Page         @relation(fields: [pageId], references: [id])
  ideaId             String?
  idea               Idea?        @relation(fields: [ideaId], references: [id])
  title              String
  titleBn            String?
  language           Locale       @default(bn) // language of on-screen text
  variantOfId        String?      // link en variant to bn original
  variantOf          Video?       @relation("Variants", fields: [variantOfId], references: [id])
  variants           Video[]      @relation("Variants")
  status             VideoStatus  @default(PLANNED)
  statusBeforeHold   VideoStatus?
  plannedPublishAt   DateTime?
  assigneeId         String?
  currentSpecId      String?
  candidateRenderId  String?
  currentApprovalId  String?
  repoPath           String?      // specs/<page>/<video-id>/
  createdAt          DateTime     @default(now())
  updatedAt          DateTime     @updatedAt
  archivedAt         DateTime?

  slot               CalendarSlot?
  beatSheets         BeatSheet[]
  specs              SceneSpec[]
  renderJobs         RenderJob[]
  renders            Render[]
  approvals          Approval[]
  packages           Package[]
  posts              PlatformPost[]
  comments           Comment[]
  statusHistory      StatusChange[]

  @@index([pageId, status])
  @@index([plannedPublishAt])
  @@index([status])
}

model StatusChange {
  id         String       @id @default(cuid())
  videoId    String
  video      Video        @relation(fields: [videoId], references: [id])
  fromStatus VideoStatus?
  toStatus   VideoStatus
  actorType  ActorType
  actorId    String?
  reason     String?
  createdAt  DateTime     @default(now())

  @@index([videoId, createdAt])
}

model BeatSheet {
  id          String   @id @default(cuid())
  videoId     String
  video       Video    @relation(fields: [videoId], references: [id])
  version     Int
  hook        String?
  setup       String?
  struggle    String?
  turn        String?
  loopEnding  String?
  emotionalArc String?
  spotlightLines Json?  // [{ "text": "...", "lang": "bn" }]
  soundPlan   String?
  notes       String?
  approvedAsScript Boolean @default(false)
  authorType  ActorType
  authorId    String?
  createdAt   DateTime @default(now())

  @@unique([videoId, version])
}

model SceneSpec {
  id              String     @id @default(cuid())
  videoId         String
  video           Video      @relation(fields: [videoId], references: [id])
  version         Int
  content         Json
  specSha256      String     // hash of canonical JSON
  schemaVersion   String     @default("1.0")
  isValid         Boolean
  validationErrors Json?
  validationWarnings Json?
  source          SpecSource
  repoCommitSha   String?
  authorType      ActorType
  authorId        String?
  createdAt       DateTime   @default(now())

  renderJobs      RenderJob[]
  renders         Render[]

  @@unique([videoId, version])
  @@index([specSha256])
}

// ---------- Rendering ----------

model RenderJob {
  id             String          @id @default(cuid())
  videoId        String
  video          Video           @relation(fields: [videoId], references: [id])
  specId         String
  spec           SceneSpec       @relation(fields: [specId], references: [id])
  status         RenderJobStatus @default(QUEUED)
  priority       Int             @default(0)
  targetNode     NodeKind?       // null = laptop preferred
  nodeId         String?
  node           RenderNode?     @relation(fields: [nodeId], references: [id])
  attempts       Int             @default(0)
  maxAttempts    Int             @default(3)
  claimedAt      DateTime?
  startedAt      DateTime?
  finishedAt     DateTime?
  leaseExpiresAt DateTime?
  fallbackDispatchedAt DateTime?
  actionsRunId   String?
  errorMessage   String?
  requestedByType ActorType
  requestedById  String?
  createdAt      DateTime        @default(now())
  updatedAt      DateTime        @updatedAt

  renders        Render[]
  logs           RenderLog[]

  @@index([status, priority])
  @@index([videoId])
}

model RenderLog {
  id        String    @id @default(cuid())
  jobId     String
  job       RenderJob @relation(fields: [jobId], references: [id])
  level     String    // info | warn | error
  message   String
  createdAt DateTime  @default(now())

  @@index([jobId, createdAt])
}

model Render {
  id             String     @id @default(cuid())
  videoId        String
  video          Video      @relation(fields: [videoId], references: [id])
  specId         String
  spec           SceneSpec  @relation(fields: [specId], references: [id])
  jobId          String?
  job            RenderJob? @relation(fields: [jobId], references: [id])
  nodeId         String?
  node           RenderNode? @relation(fields: [nodeId], references: [id])
  nodeKind       NodeKind
  storageKey     String     // final.mp4 in object storage
  coverKey       String?
  fileName       String
  fileSizeBytes  BigInt
  sha256         String     // computed by server from stored bytes
  reportedSha256 String?    // hash reported by node, must match
  durationSec    Float?
  width          Int?
  height         Int?
  fps            Float?
  videoCodec     String?
  audioCodec     String?
  hasAudio       Boolean?
  loudnessLufs   Float?
  truePeakDb     Float?
  qcStatus       QcStatus   @default(PENDING)
  qcReport       Json?
  duplicateOfId  String?
  createdAt      DateTime   @default(now())

  approvals      Approval[]

  @@index([videoId, createdAt])
  @@index([sha256])
}

// ---------- Review and approval ----------

model Comment {
  id          String    @id @default(cuid())
  videoId     String
  video       Video     @relation(fields: [videoId], references: [id])
  renderId    String?
  beatSheetId String?
  specId      String?
  parentId    String?
  parent      Comment?  @relation("Replies", fields: [parentId], references: [id])
  replies     Comment[] @relation("Replies")
  authorType  ActorType
  authorId    String?
  author      User?     @relation(fields: [authorId], references: [id])
  body        String
  timecodeMs  Int?      // timestamp in video
  blocking    Boolean   @default(false)
  resolvedAt  DateTime?
  resolvedById String?
  createdAt   DateTime  @default(now())

  @@index([videoId, createdAt])
}

model ReviewChecklist {
  id        String   @id @default(cuid())
  videoId   String
  renderId  String
  items     Json     // { "style": "pass", "silentStory": "pass", "licenses": "pass", "safeArea": "warn", "loop": "pass", "cover": "pass", "packaging": "na" }
  firstCheckById String?
  firstCheckAt   DateTime?
  updatedAt DateTime @updatedAt

  @@unique([videoId, renderId])
}

model Approval {
  id             String         @id @default(cuid())
  videoId        String
  video          Video          @relation(fields: [videoId], references: [id])
  renderId       String
  render         Render         @relation(fields: [renderId], references: [id])
  decision       ReviewDecision
  fileSha256     String         // hash recomputed by server at decision time
  specSha256     String
  decidedById    String         // must be a human user
  note           String?
  revokedAt      DateTime?
  revokedById    String?
  invalidatedAt  DateTime?
  invalidatedReason String?
  createdAt      DateTime       @default(now())

  confirmations  PublishConfirmation[]

  @@index([videoId, createdAt])
  @@index([renderId])
}

// ---------- Packaging ----------

model Package {
  id            String          @id @default(cuid())
  videoId       String
  video         Video           @relation(fields: [videoId], references: [id])
  platform      Platform
  version       Int             @default(1)
  status        PackagingStatus @default(DRAFT)
  title         String?
  caption       String?         // description/caption without hashtags
  hashtags      String[]
  tags          String[]        // YouTube tags
  firstComment  String?
  coverAssetId  String?
  coverKey      String?
  coverAtMs     Int?            // IG thumb_offset alternative
  options       Json?           // platform-specific: shareToFeed, categoryId, madeForKids, notifySubscribers
  updatedByType ActorType
  updatedById   String?
  createdAt     DateTime        @default(now())
  updatedAt     DateTime        @updatedAt

  @@unique([videoId, platform])
}

model PackageRevision {
  id        String   @id @default(cuid())
  packageId String
  version   Int
  snapshot  Json
  actorType ActorType
  actorId   String?
  createdAt DateTime @default(now())

  @@unique([packageId, version])
}

// ---------- Publishing ----------

model PublishConfirmation {
  id             String    @id @default(cuid())
  videoId        String
  approvalId     String
  approval       Approval  @relation(fields: [approvalId], references: [id])
  fileSha256     String
  platforms      Platform[]
  schedule       Json      // { "YOUTUBE_SHORTS": "2027-01-05T18:00:00Z" | "now" }
  packagingHashes Json     // hash of each platform package at confirmation time
  confirmedById  String    // human only
  confirmedAt    DateTime  @default(now())
  cancelledAt    DateTime?
  cancelledById  String?
  cancelReason   String?

  posts          PlatformPost[]

  @@index([videoId])
}

model PlatformPost {
  id               String          @id @default(cuid())
  videoId          String?
  video            Video?          @relation(fields: [videoId], references: [id])
  accountId        String
  account          PlatformAccount @relation(fields: [accountId], references: [id])
  platform         Platform
  confirmationId   String?
  confirmation     PublishConfirmation? @relation(fields: [confirmationId], references: [id])
  method           PublishMethod
  status           PostStatus      @default(NOT_PLANNED)
  source           PostSource      @default(DASHBOARD_API)
  scheduledAt      DateTime?
  publishedAt      DateTime?
  externalId       String?         // platform media/video id
  url              String?
  uploadedFileSha256 String?       // hash verified right before upload
  platformContainerId String?      // IG container / FB video id during upload
  attempts         Int             @default(0)
  lastError        String?
  lastErrorCode    String?
  approvalWarning  Boolean         @default(false) // native post linked to unapproved video
  markedById       String?
  createdAt        DateTime        @default(now())
  updatedAt        DateTime        @updatedAt

  metrics          MetricSnapshot[]

  @@unique([platform, externalId])
  @@index([videoId])
  @@index([status, scheduledAt])
}

// ---------- Analytics ----------

model MetricSnapshot {
  id            String       @id @default(cuid())
  postId        String
  post          PlatformPost @relation(fields: [postId], references: [id])
  capturedAt    DateTime     @default(now())
  periodStart   DateTime?    // for weekly period metrics
  periodEnd     DateTime?
  source        MetricSource
  views         Int?
  likes         Int?
  comments      Int?
  shares        Int?
  saves         Int?
  reach         Int?
  avgWatchTimeSec Float?
  followersGained Int?
  raw           Json?        // raw API response for traceability
  enteredById   String?      // for MANUAL

  @@index([postId, capturedAt])
}

model WeeklyReport {
  id          String   @id @default(cuid())
  weekStart   DateTime @unique
  generatedAt DateTime @default(now())
  summary     Json
  storageKey  String?
}

// ---------- Libraries ----------

model License {
  id                 String      @id @default(cuid())
  type               LicenseType
  sourceUrl          String?
  author             String?
  attributionRequired Boolean    @default(false)
  attributionText    String?
  proofKey           String?
  notes              String?
  createdAt          DateTime    @default(now())
}

model Asset {
  id          String    @id @default(cuid())
  key         String    @unique // referenced by specs
  name        String
  type        AssetType
  pageId      String?
  storageKey  String
  version     Int       @default(1)
  tags        String[]
  licenseId   String
  deprecatedAt DateTime?
  uploadedByType ActorType
  uploadedById String?
  createdAt   DateTime  @default(now())

  @@index([type])
}

model Sound {
  id           String    @id @default(cuid())
  key          String    @unique
  name         String
  type         SoundType
  storageKey   String
  durationSec  Float?
  licenseId    String    // required
  copyrightRisk Boolean  @default(false)
  tags         String[]
  deprecatedAt DateTime?
  createdAt    DateTime  @default(now())
}

// ---------- Connections ----------

model Connection {
  id            String             @id @default(cuid())
  provider      ConnectionProvider
  label         String
  status        ConnectionStatus   @default(DISCONNECTED)
  externalUserId String?
  scopes        String[]
  config        Json?              // non-secret config, e.g. repo owner/name/branch
  lastSyncAt    DateTime?
  lastError     String?
  connectedById String?
  createdAt     DateTime           @default(now())
  updatedAt     DateTime           @updatedAt

  tokens        PlatformToken[]
  accounts      PlatformAccount[]
}

model PlatformToken {
  id               String     @id @default(cuid())
  connectionId     String
  connection       Connection @relation(fields: [connectionId], references: [id])
  kind             String     // user | page | channel | refresh | installation
  subjectId        String?    // FB page id, YT channel id
  accessTokenEnc   String     // AES-256-GCM ciphertext (base64: iv|tag|data)
  refreshTokenEnc  String?
  expiresAt        DateTime?
  scopes           String[]
  createdAt        DateTime   @default(now())
  updatedAt        DateTime   @updatedAt

  @@index([connectionId, kind])
}

model SyncCursor {
  id         String   @id @default(cuid())
  scope      String   @unique // e.g. "github:main", "youtube:UCxxx", "fbpage:123"
  cursor     String?
  lastRunAt  DateTime?
  lastStatus String?
  lastError  String?
}

model WebhookDelivery {
  id          String   @id @default(cuid())
  provider    String
  deliveryId  String   @unique
  event       String
  receivedAt  DateTime @default(now())
  processedAt DateTime?
  status      String
  error       String?
}

// ---------- Notifications, audit, settings ----------

model Notification {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  type      String
  title     String
  body      String?
  link      String?
  readAt    DateTime?
  createdAt DateTime @default(now())

  @@index([userId, readAt])
}

model NotificationPreference {
  id       String              @id @default(cuid())
  userId   String
  user     User                @relation(fields: [userId], references: [id])
  event    String
  channel  NotificationChannel
  enabled  Boolean             @default(true)

  @@unique([userId, event, channel])
}

model AuditLog {
  id         String    @id @default(cuid())
  actorType  ActorType
  actorId    String?
  actorLabel String?
  action     String    // e.g. "approval.create", "publish.confirm", "post.upload"
  entityType String
  entityId   String?
  pageId     String?
  summary    String
  before     Json?
  after      Json?
  ip         String?
  userAgent  String?
  requestId  String?
  createdAt  DateTime  @default(now())

  @@index([entityType, entityId])
  @@index([actorType, actorId])
  @@index([createdAt])
}

model Setting {
  key       String   @id
  value     Json
  updatedAt DateTime @updatedAt
  updatedById String?
}
```

Notes:
- `License` is referenced by `Asset.licenseId` and `Sound.licenseId` (add relations in implementation).
- Audit rows must never be updated or deleted by application code; enforce with DB grants (revoke UPDATE/DELETE on `AuditLog` for the app role) if the host allows.
- Store file hashes as lowercase hex (64 chars).

---


## 6. API specification

### 6.1 Conventions

- Base path: `/api`. JSON request/response, UTF-8. Times ISO 8601 UTC.
- **Auth types**:
  - `session`: logged-in user cookie (browser UI). Mutations require CSRF protection (same-site cookies + Origin check).
  - `agent`: header `Authorization: Bearer vk_agent_<prefix>_<secret>`.
  - `node`: header `Authorization: Bearer vk_node_<prefix>_<secret>`.
  - `cron`: header `Authorization: Bearer <CRON_SECRET>` for internal cron routes.
- Errors: `{ "error": { "code": "STRING_CODE", "message": "Human readable", "details": {...} } }` with proper HTTP status (400 validation, 401 unauthenticated, 403 forbidden, 404 not found, 409 conflict/invalid state, 422 semantic validation, 429 rate limited).
- Lists: `?cursor=&limit=` (default 50, max 200) → `{ "items": [...], "nextCursor": "..." }`.
- Idempotency: POST endpoints that create jobs or posts accept `Idempotency-Key` header.
- Rate limits: agent keys 120 requests/min; node tokens 60/min; login 10/15 min per IP.
- Every mutation writes an audit log entry.

### 6.2 Internal UI endpoints (session auth)

The UI uses route handlers under `/api/...`. Server Actions are acceptable if they call the same service layer and authorization checks.

| Method | Path | Roles | Purpose |
|---|---|---|---|
| GET | /api/me | any user | Current user, role, flags, prefs |
| GET/POST | /api/pages | GET all; POST Owner/Admin | List / create pages |
| GET/PATCH | /api/pages/{id} | GET all; PATCH Owner/Admin | Page detail / edit |
| POST | /api/pages/{id}/generate-slots | Owner/Admin/Editor | Generate cadence slots `{ "weeks": 8 }` |
| GET | /api/calendar?from=&to=&pageIds=&status= | all | Calendar items |
| PATCH | /api/calendar/items/{id}/move | Owner/Admin/Editor | Reschedule `{ "plannedAt": "...", "shiftFollowingDays": 0, "moveScheduledPosts": false }` |
| GET/POST | /api/ideas | GET all; POST Owner/Admin/Editor | Ideas |
| PATCH | /api/ideas/{id} | Owner/Admin/Editor | Edit / status change |
| POST | /api/ideas/{id}/assign | Owner/Admin/Editor | `{ "pageId": "...", "slotId": "...", "plannedPublishAt": "..." }` → creates Video |
| GET/POST | /api/videos | GET all; POST Owner/Admin/Editor | Videos |
| GET/PATCH | /api/videos/{code} | GET all; PATCH Owner/Admin/Editor | Video detail |
| POST | /api/videos/{code}/transition | depends (section 4.2) | `{ "to": "IN_REVIEW", "reason": "" }` |
| GET/POST | /api/videos/{code}/beat-sheets | GET all; POST writers | Versions |
| GET/POST | /api/videos/{code}/specs | GET all; POST writers | Spec versions |
| POST | /api/specs/validate | writers | `{ "content": {...} }` → validation result |
| GET/POST | /api/render-jobs | GET all; POST Owner/Admin/Editor | Queue / list |
| POST | /api/render-jobs/{id}/retry | Owner/Admin/Editor | Retry |
| POST | /api/render-jobs/{id}/cancel | Owner/Admin/Editor | Cancel |
| POST | /api/render-jobs/{id}/fallback | Owner/Admin | Force Actions fallback |
| GET | /api/render-nodes | Owner/Admin/Editor | Node health |
| POST | /api/videos/{code}/renders/upload | Owner/Admin/Editor | Manual render upload (multipart or signed upload) |
| POST | /api/videos/{code}/candidate-render | Owner/Admin/Editor | `{ "renderId": "..." }` |
| GET | /api/renders/{id}/file | all | Redirect to short-lived signed URL |
| GET/POST | /api/videos/{code}/comments | readers / commenters | Timestamped comments |
| PATCH | /api/comments/{id} | author/Owner/Admin | Resolve, edit |
| PUT | /api/videos/{code}/checklist | Owner/Admin/Editor/Reviewer | Checklist + first check |
| POST | /api/videos/{code}/approve | **Owner / Admin canApprove** | Content approval |
| POST | /api/videos/{code}/request-changes | Owner/Admin/Editor/Reviewer | `{ "comment": "..." }` |
| POST | /api/videos/{code}/reject | Owner/Admin | `{ "reason": "..." }` |
| POST | /api/videos/{code}/revoke-approval | Owner / Admin canApprove | `{ "reason": "..." }` |
| GET/PUT | /api/videos/{code}/packages/{platform} | GET all; PUT packagers | Packaging |
| POST | /api/videos/{code}/publish-confirmation | **Owner / Admin canPublish** | Confirm publish |
| POST | /api/publish-confirmations/{id}/cancel | Owner/Admin | Cancel |
| GET | /api/posts | all | Publishing board / posted library |
| POST | /api/posts/{id}/retry | Owner/Admin/Editor | Retry failed post |
| POST | /api/posts/{id}/switch-to-manual | Owner/Admin/Editor | Change method |
| GET | /api/posts/{id}/manual-kit | Owner/Admin/Editor | Download URLs + copy texts (only if approval valid) |
| POST | /api/posts/{id}/mark-posted | Owner/Admin/Editor | `{ "url": "...", "publishedAt": "...", "note": "" }` |
| POST | /api/posts/import/{id}/link | Owner/Admin/Editor | `{ "videoId": "..." }` |
| GET | /api/analytics/... | all | Aggregations |
| POST | /api/metrics/manual | Owner/Admin/Editor | Manual metric entry |
| CRUD | /api/assets, /api/sounds | writers | Libraries |
| GET/POST | /api/connections/... | Owner/Admin | OAuth start/callback, disconnect, sync now |
| CRUD | /api/team, /api/invites, /api/api-keys, /api/nodes | Owner (Admin limited) | Team |
| GET | /api/audit | Owner/Admin | Audit log |
| GET/PUT | /api/settings | Owner/Admin | Settings |
| GET/PATCH | /api/notifications | self | Notifications |

**Approve example**

Request: `POST /api/videos/MW-2027-003/approve`
```json
{ "renderId": "rnd_123", "expectedSha256": "3b1f...e9", "watchedConfirmed": true, "note": "Looks good" }
```
Response 200:
```json
{
  "approval": { "id": "apr_1", "decision": "APPROVED", "fileSha256": "3b1f...e9", "decidedBy": "Tanvir Hasan", "createdAt": "2027-01-03T17:12:00Z" },
  "video": { "code": "MW-2027-003", "status": "APPROVED" }
}
```
Errors: 403 `NOT_ALLOWED_TO_APPROVE`; 409 `HASH_MISMATCH` (file changed since the page loaded); 409 `INVALID_STATE`; 422 `BLOCKING_COMMENTS_OPEN`.

**Publish confirmation example**

`POST /api/videos/MW-2027-003/publish-confirmation`
```json
{
  "confirmed": true,
  "expectedSha256": "3b1f...e9",
  "platforms": [
    { "platform": "YOUTUBE_SHORTS", "method": "API", "publishAt": "2027-01-05T18:00:00Z" },
    { "platform": "FACEBOOK_REELS", "method": "API", "publishAt": "now" },
    { "platform": "INSTAGRAM_REELS", "method": "API", "publishAt": "now" },
    { "platform": "TIKTOK", "method": "MANUAL", "publishAt": "2027-01-05T18:00:00Z" }
  ]
}
```
Response 201:
```json
{
  "confirmation": { "id": "pcf_1", "approvalId": "apr_1", "fileSha256": "3b1f...e9", "confirmedBy": "Tanvir Hasan" },
  "posts": [
    { "id": "pst_1", "platform": "YOUTUBE_SHORTS", "status": "SCHEDULED", "scheduledAt": "2027-01-05T18:00:00Z" },
    { "id": "pst_2", "platform": "FACEBOOK_REELS", "status": "CONFIRMED" },
    { "id": "pst_3", "platform": "INSTAGRAM_REELS", "status": "CONFIRMED" },
    { "id": "pst_4", "platform": "TIKTOK", "status": "MANUAL_PENDING" }
  ],
  "video": { "status": "SCHEDULED" }
}
```
Errors: 403 `NOT_ALLOWED_TO_PUBLISH`; 409 `APPROVAL_INVALID`; 409 `PACKAGING_INCOMPLETE`; 409 `CONNECTION_MISSING` (offer manual).

### 6.3 Agent API (`/api/agent/v1`, agent auth)

Scopes: `pages:read`, `ideas:read`, `ideas:write`, `videos:read`, `scripts:write`, `specs:write`, `status:write`, `renders:request`, `packaging:write`, `comments:write`, `assets:write`, `analytics:read`, `calendar:read`, `calendar:propose`.

Hard denials for all agent keys (403 `AGENT_FORBIDDEN`): approve, revoke approval, reject, publish confirmation, publish, retry publish, mark posted, delete anything, team, keys, connections, settings.

| Method | Path | Scope | Purpose |
|---|---|---|---|
| GET | /api/agent/v1/me | any | Key info, scopes, pages |
| GET | /api/agent/v1/pages | pages:read | Pages with cadence and platforms |
| GET | /api/agent/v1/calendar?from=&to=&page= | calendar:read | Calendar |
| POST | /api/agent/v1/calendar/proposals | calendar:propose | Propose a date move (creates a pending proposal for humans; does not move) |
| GET/POST | /api/agent/v1/ideas | ideas:read / ideas:write | List / create ideas |
| PATCH | /api/agent/v1/ideas/{id} | ideas:write | Edit idea (cannot assign to production slot unless allowed; assignment stays human) |
| GET | /api/agent/v1/videos?page=&status=&updatedSince= | videos:read | Work queue for the agent |
| GET | /api/agent/v1/videos/{code} | videos:read | Full video state incl. review comments and change requests |
| POST | /api/agent/v1/videos/{code}/beat-sheets | scripts:write | New beat sheet version |
| POST | /api/agent/v1/videos/{code}/specs | specs:write | New spec version (validated) |
| POST | /api/agent/v1/videos/{code}/status | status:write | Allowed: SCRIPT, SPEC_READY, IN_REVIEW (only from RENDERED) |
| POST | /api/agent/v1/videos/{code}/render-requests | renders:request | Queue render |
| PUT | /api/agent/v1/videos/{code}/packages/{platform} | packaging:write | Packaging draft (status forced to DRAFT unless human marks READY) |
| POST | /api/agent/v1/videos/{code}/comments | comments:write | Comment |
| GET | /api/agent/v1/assets, /sounds | videos:read | Library keys for specs |
| POST | /api/agent/v1/assets, /sounds | assets:write | Upload with license metadata (license required) |
| GET | /api/agent/v1/analytics/weekly?weekStart= | analytics:read | Weekly report |
| GET | /api/agent/v1/changes?since= | videos:read | Change feed (status changes, comments, review decisions) for polling |

**Create spec example**

`POST /api/agent/v1/videos/MW-2027-003/specs`
```json
{ "content": { "schemaVersion": "1.0", "videoId": "MW-2027-003", "...": "see section 7" }, "note": "v2 after review comments" }
```
Response 201:
```json
{ "spec": { "id": "spc_9", "version": 2, "isValid": true, "warnings": ["shot count 2 is outside recommended 8-12"], "specSha256": "aa12..." }, "video": { "status": "SPEC_READY" }, "approvalInvalidated": false }
```
Invalid spec → 422:
```json
{ "error": { "code": "SPEC_INVALID", "message": "Scene spec failed validation", "details": { "errors": [ { "path": "/shots/3/endSec", "message": "must equal next shot startSec" } ] } } }
```

Agent forbidden example → 403:
```json
{ "error": { "code": "AGENT_FORBIDDEN", "message": "Agents cannot approve or publish." } }
```

### 6.4 Render node API (`/api/nodes/v1`, node auth)

| Method | Path | Purpose |
|---|---|---|
| POST | /api/nodes/v1/heartbeat | Laptop heartbeat |
| GET | /api/nodes/v1/jobs/next | Claim next job (laptop). Returns 204 if none |
| POST | /api/nodes/v1/jobs/{id}/progress | Status + log lines |
| POST | /api/nodes/v1/jobs/{id}/upload-url | Get signed upload URLs for final.mp4, cover.png, logs |
| POST | /api/nodes/v1/jobs/{id}/complete | Report result metadata |
| POST | /api/nodes/v1/jobs/{id}/fail | Report failure |
| GET | /api/nodes/v1/specs/{specId} | Download spec JSON (alternative to repo) |
| GET | /api/nodes/v1/assets/manifest | Asset + sound keys with download URLs and hashes |

**Heartbeat**
```json
{ "nodeName": "tanvir-laptop", "agentVersion": "1.0.0", "os": "Windows 11", "freeDiskMb": 120000, "currentJobId": null, "lastRunResult": "ok", "sentAt": "2027-01-03T20:00:05Z" }
```
Response: `{ "ok": true, "serverTime": "...", "pendingJobs": 2, "config": { "pollHintSec": 900 } }`

The laptop should send a heartbeat every time Task Scheduler runs it (logon and 21:00) and every 30–60 min while awake if possible. Health: ONLINE if last heartbeat < 2 h, STALE 2–12 h, OFFLINE ≥ fallback threshold (default 12 h).

**Claim job** response:
```json
{
  "job": { "id": "job_1", "videoCode": "MW-2027-003", "specVersion": 2, "leaseExpiresAt": "2027-01-03T23:00:00Z" },
  "spec": { "...": "scene spec" },
  "outputNaming": "MW-2027-003_v2"
}
```
Claiming is atomic (single UPDATE ... WHERE status = QUEUED) so laptop and Actions never claim the same job at once; fallback creates a separate job attempt linked to the same spec.

**Complete**
```json
{
  "files": { "videoKey": "renders/MW-2027-003/v2/job_1/final.mp4", "coverKey": "renders/MW-2027-003/v2/job_1/cover.png" },
  "reportedSha256": "3b1f...e9",
  "qc": { "durationSec": 36.0, "width": 1080, "height": 1920, "fps": 30, "hasAudio": true, "loudnessLufs": -14.1, "truePeakDb": -1.6 }
}
```
Server downloads/streams the stored object, computes SHA-256 itself, compares with `reportedSha256` (mismatch → job FAILED `HASH_MISMATCH_UPLOAD`), runs QC checks, creates Render.

### 6.5 Webhooks (inbound)

| Path | Source | Verification | Handling |
|---|---|---|---|
| POST /api/webhooks/github | GitHub repo | `X-Hub-Signature-256` HMAC with `GITHUB_WEBHOOK_SECRET`; dedupe `X-GitHub-Delivery` | On push to branch: sync changed specs, packages, status files, renders (section 9). On workflow_run: update Actions node status. |
| POST /api/webhooks/actions-result | GitHub Actions backup workflow | HMAC signature with `ACTIONS_CALLBACK_SECRET` | Same payload as node complete/fail for a job. |
| GET/POST /api/webhooks/meta | Meta | GET verification with `META_WEBHOOK_VERIFY_TOKEN`; POST `X-Hub-Signature-256` with app secret | Optional: Page feed changes → trigger native post sync. Polling is the primary sync. |
| POST /api/inngest | Inngest | Inngest signing key | Job execution |

### 6.6 Cron / scheduled jobs

| Job | Schedule (UTC) | Purpose |
|---|---|---|
| render-fallback-check | every 15 min | Detect offline laptop / failed / timed-out jobs → dispatch Actions |
| node-health | every 15 min | Update node health, notify on offline |
| publish-due | every 5 min | Execute confirmed posts whose time has come (hash re-check first) |
| publish-status-poll | every 5 min | Check IG container / FB processing / YT processing status |
| native-sync | every 60 min (Phase 2) | Import posts from YouTube, FB Page, IG account |
| token-refresh | daily | Refresh Meta/IG long-lived tokens before expiry; flag expiring |
| github-sync | every 15 min (backup to webhook) | Pull repo changes |
| metrics-snapshot | weekly Monday 05:00 Budapest | Collect metrics, build weekly report |
| calendar-slots | daily | Generate cadence slots for next 8 weeks |
| notifications-digest | daily 07:00 Budapest | Optional email digest |

All cron endpoints require `cron` auth or Inngest signing.

---


## 7. JSON scene-spec schema

The scene spec is the contract between agents, the dashboard, the laptop renderer and GitHub Actions. Schema version `"1.0"`. The dashboard validates with Ajv (draft 2020-12) plus the semantic rules below. The same schema file must live in the repo at `schemas/scene-spec.schema.json` so all validators agree.

### 7.1 JSON Schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://tanvir.local/schemas/scene-spec.schema.json",
  "title": "Voiceless 2D story scene spec",
  "type": "object",
  "additionalProperties": false,
  "required": ["schemaVersion", "videoId", "page", "version", "fps", "width", "height", "durationSec", "background", "language", "shots", "audio", "cover"],
  "properties": {
    "schemaVersion": { "const": "1.0" },
    "videoId": { "type": "string", "pattern": "^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$" },
    "page": { "type": "string", "pattern": "^[a-z0-9-]{2,63}$" },
    "version": { "type": "integer", "minimum": 1 },
    "fps": { "const": 30 },
    "width": { "const": 1080 },
    "height": { "const": 1920 },
    "durationSec": { "type": "number", "minimum": 3, "maximum": 90 },
    "background": { "type": "string", "pattern": "^#[0-9A-Fa-f]{6}$", "default": "#000000" },
    "language": { "enum": ["bn", "en"] },
    "shots": { "type": "array", "minItems": 1, "maxItems": 30, "items": { "$ref": "#/$defs/shot" } },
    "audio": {
      "type": "object",
      "additionalProperties": false,
      "required": ["targetLufs", "truePeakDb"],
      "properties": {
        "targetLufs": { "type": "number", "default": -14 },
        "truePeakDb": { "type": "number", "maximum": -1 },
        "musicBed": {
          "type": ["object", "null"],
          "additionalProperties": false,
          "required": ["asset"],
          "properties": {
            "asset": { "type": "string" },
            "gainDb": { "type": "number", "default": 0 },
            "fadeInSec": { "type": "number", "minimum": 0, "default": 0 },
            "fadeOutSec": { "type": "number", "minimum": 0, "default": 0 }
          }
        },
        "loopCrossfadeMs": { "type": "integer", "minimum": 0, "maximum": 500, "default": 30 }
      }
    },
    "cover": {
      "type": "object",
      "additionalProperties": false,
      "required": ["atSec"],
      "properties": {
        "atSec": { "type": "number", "minimum": 0 },
        "text": { "type": ["string", "null"], "maxLength": 60 }
      }
    },
    "notes": { "type": "string", "maxLength": 2000 }
  },
  "$defs": {
    "beat": { "enum": ["hook", "setup", "struggle", "turn", "resolution", "loop-ending"] },
    "motion": { "enum": ["idle", "walk-left", "walk-right", "run-right", "reach-up", "reach-out", "bend", "kneel", "sit", "stand-up", "hug", "hold-hands", "wave", "look-up", "look-down", "jump", "fall", "pick-up", "give", "custom"] },
    "actor": {
      "type": "object",
      "additionalProperties": false,
      "required": ["asset", "x", "y"],
      "properties": {
        "asset": { "type": "string" },
        "pose": { "type": "string" },
        "x": { "type": "number", "minimum": 0, "maximum": 1 },
        "y": { "type": "number", "minimum": 0, "maximum": 1 },
        "scale": { "type": "number", "minimum": 0.1, "maximum": 3, "default": 1 },
        "flipX": { "type": "boolean", "default": false },
        "motion": { "$ref": "#/$defs/motion" },
        "motionParams": { "type": "object" },
        "to": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "x": { "type": "number", "minimum": 0, "maximum": 1 },
            "y": { "type": "number", "minimum": 0, "maximum": 1 },
            "scale": { "type": "number" }
          }
        },
        "easing": { "enum": ["linear", "ease-in", "ease-out", "ease-in-out"], "default": "ease-in-out" }
      }
    },
    "prop": {
      "type": "object",
      "additionalProperties": false,
      "required": ["asset", "x", "y"],
      "properties": {
        "asset": { "type": "string" },
        "x": { "type": "number", "minimum": 0, "maximum": 1 },
        "y": { "type": "number", "minimum": 0, "maximum": 1 },
        "scale": { "type": "number", "default": 1 },
        "accentColor": { "type": ["string", "null"], "pattern": "^#[0-9A-Fa-f]{6}$" },
        "motion": { "type": "string" }
      }
    },
    "spotlightText": {
      "type": ["object", "null"],
      "additionalProperties": false,
      "required": ["text", "lang"],
      "properties": {
        "text": { "type": "string", "minLength": 1, "maxLength": 80 },
        "lang": { "enum": ["bn", "en"] },
        "kind": { "enum": ["story", "page-name"], "default": "story" },
        "startOffsetSec": { "type": "number", "minimum": 0, "default": 0 },
        "durationSec": { "type": "number", "minimum": 1.5 }
      }
    },
    "sfx": {
      "type": "object",
      "additionalProperties": false,
      "required": ["asset", "atSec"],
      "properties": {
        "asset": { "type": "string" },
        "atSec": { "type": "number", "minimum": 0 },
        "gainDb": { "type": "number", "default": 0 }
      }
    },
    "camera": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "zoomFrom": { "type": "number", "minimum": 1, "maximum": 1.1, "default": 1 },
        "zoomTo": { "type": "number", "minimum": 1, "maximum": 1.1, "default": 1 }
      }
    },
    "shot": {
      "type": "object",
      "additionalProperties": false,
      "required": ["id", "startSec", "endSec", "beat", "actors"],
      "properties": {
        "id": { "type": "string", "pattern": "^s[0-9]+$" },
        "startSec": { "type": "number", "minimum": 0 },
        "endSec": { "type": "number", "minimum": 0 },
        "beat": { "$ref": "#/$defs/beat" },
        "actors": { "type": "array", "maxItems": 2, "items": { "$ref": "#/$defs/actor" } },
        "props": { "type": "array", "items": { "$ref": "#/$defs/prop" } },
        "spotlightText": { "$ref": "#/$defs/spotlightText" },
        "sfx": { "type": "array", "items": { "$ref": "#/$defs/sfx" } },
        "camera": { "$ref": "#/$defs/camera" },
        "transitionIn": { "enum": ["cut", "crossfade"], "default": "cut" }
      }
    }
  }
}
```

### 7.2 Semantic rules (validated in code)

Errors (block saving as valid / block render):
1. `videoId` and `page` must match the video and its page in the dashboard; `version` must be the next version number.
2. Shots ordered by `startSec`; first shot `startSec = 0`; each shot `endSec > startSec`; each shot's `startSec` equals previous shot's `endSec` (continuous, no gaps/overlaps); last shot `endSec = durationSec`.
3. Shot ids unique.
4. Max 2 actors per shot.
5. Every `asset` referenced by actors, props, sfx and musicBed must exist in the asset/sound library (by key) and not be copyright-risk flagged.
6. Every sound used must have a license record with type ≠ UNKNOWN.
7. SFX `atSec` must be within the shot's time range.
8. `cover.atSec` < `durationSec`.
9. Spotlight text: 2–5 words (warning if outside), max 2 lines.
10. No voiceover fields; unknown properties rejected.

Warnings (do not block):
- Shot count outside 8–12.
- `durationSec` outside 30–60 (style guide range; architecture example used 36 s; FB Reels allows 3–90 s).
- Fewer than 3 or more than 5 spotlight texts in the whole video.
- Last shot beat is not `loop-ending`, or last shot actors differ from first shot actors (loop check).
- Actor positions outside safe area (x 120–900 px, y 320–1450 px → normalized x 0.111–0.833, y 0.167–0.755).
- Deprecated assets.

### 7.3 Example (structure only, not a real video)

```json
{
  "schemaVersion": "1.0",
  "videoId": "MW-2027-003",
  "page": "mothers-warmth",
  "version": 1,
  "fps": 30,
  "width": 1080,
  "height": 1920,
  "durationSec": 36,
  "background": "#000000",
  "language": "bn",
  "shots": [
    {
      "id": "s1",
      "startSec": 0,
      "endSec": 3,
      "beat": "hook",
      "actors": [
        { "asset": "mother", "x": 0.38, "y": 0.62, "motion": "give" },
        { "asset": "child-small", "x": 0.56, "y": 0.66, "motion": "reach-out" }
      ],
      "props": [{ "asset": "plate", "x": 0.47, "y": 0.66, "accentColor": "#FFE3A3" }],
      "spotlightText": { "text": "বড় অংশটা", "lang": "bn", "durationSec": 2.5 },
      "sfx": [{ "asset": "soft-tone", "atSec": 0.4 }]
    },
    {
      "id": "s2",
      "startSec": 3,
      "endSec": 36,
      "beat": "loop-ending",
      "actors": [
        { "asset": "mother", "x": 0.38, "y": 0.62, "motion": "give" },
        { "asset": "child-small", "x": 0.56, "y": 0.66, "motion": "reach-out" }
      ],
      "spotlightText": null,
      "sfx": [],
      "transitionIn": "crossfade"
    }
  ],
  "audio": { "targetLufs": -14, "truePeakDb": -1.5, "musicBed": { "asset": "warm-piano-bed", "fadeOutSec": 1.5 }, "loopCrossfadeMs": 30 },
  "cover": { "atSec": 1.2, "text": null }
}
```
(The example shortens the middle of the story into one shot to save space; real specs have 8–12 shots.)

---


## 8. Integration specifications

Facts below were re-checked against the official documentation on 31 December 2026. Links are in section 17. Platform APIs change; the builder must re-check limits and permission names during Phase 2 and record differences in `DEVIATIONS.md`.

### 8.1 Common publishing gate (applies to every platform and to manual posting)

```mermaid
sequenceDiagram
  participant H as Owner (human)
  participant D as Dashboard server
  participant P as Platform API
  H->>D: Content approval (render id, expected hash)
  D->>D: Recompute SHA-256 of stored file, compare, save Approval
  H->>D: Publish confirmation (platforms, times, expected hash)
  D->>D: Check approval valid + packaging READY, save PublishConfirmation
  D->>D: At publish time: recompute hash, check approval + confirmation valid
  alt valid
    D->>P: Upload approved file + packaging
    P-->>D: Platform id / processing status
    D->>D: Poll until published, save URL, audit
  else invalid
    D->>D: Mark FAILED (APPROVAL_INVALID), notify Owner, send nothing
  end
```

Rules:
- Only posts with a valid `PublishConfirmation` may be sent. Scheduled jobs re-run the gate at execution time.
- Store `uploadedFileSha256` on the post.
- Every attempt is logged with request id; never log tokens.
- Idempotency: before retrying an upload after a network error, check whether the platform already has the post (by stored container/video id or by listing recent posts) to avoid duplicates.
- If API publishing is disabled in settings or the connection is broken, the post becomes `MANUAL_PENDING`.

### 8.2 YouTube (Data API v3 + Analytics API)

**Setup**: Google Cloud project with YouTube Data API v3 (and YouTube Analytics API for Phase 3) enabled; OAuth consent screen; OAuth client (web) with redirect `{APP_URL}/api/connections/youtube/callback`.

**OAuth flow**: Authorization Code with PKCE, `access_type=offline`, `prompt=consent` (to get a refresh token). `state` stored server-side and checked. One connection per channel/page.

**Scopes**:
- Upload: `https://www.googleapis.com/auth/youtube.upload`
- Read channel/videos and update metadata/privacy: `https://www.googleapis.com/auth/youtube` (or `youtube.force-ssl`)
- First comment: `commentThreads.insert` requires `https://www.googleapis.com/auth/youtube.force-ssl`
- Analytics: `https://www.googleapis.com/auth/yt-analytics.readonly`
- Recommended set: `youtube.upload`, `youtube.force-ssl`, `yt-analytics.readonly`, `youtube.readonly`.

**Tokens**: store refresh token encrypted; refresh access tokens with Google token endpoint when expired. If refresh fails with `invalid_grant` (revoked, or consent screen in "Testing" mode where refresh tokens expire after 7 days), mark connection EXPIRED and notify Owner. Publishing the consent screen to production avoids the 7-day testing expiry (verify in Google docs during build).

**Quota** (verified): default per project per day: 100 `videos.insert` calls (own bucket, 1 unit each), 100 `search.list` calls, and 10,000 units for all other endpoints. `thumbnails.set` costs 50 units; `videos.list` costs 1. Daily quotas reset at midnight Pacific Time. Track estimated usage in the dashboard and stop non-essential calls at 80%.

**Unverified projects** (verified): videos uploaded with `videos.insert` from unverified API projects are **not** restricted to private viewing; no compliance audit is needed to upload public or unlisted videos within the default quota. An audit is needed only to request quota beyond the default.

**Upload flow (step by step)**:
1. Gate check (8.1).
2. Start a resumable upload: `POST https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status&notifySubscribers={bool}`.
   - Body: `snippet.title`, `snippet.description` (caption + hashtags), `snippet.tags`, `snippet.categoryId`, `snippet.defaultLanguage`; `status.selfDeclaredMadeForKids = false`.
   - Privacy: for **scheduled** posts upload with `status.privacyStatus = "private"` and `status.publishAt = <ISO time>` (publishAt can be set only if privacy is private and the video was never published). For **publish now**, use the privacy chosen in packaging (default `public`).
   - Alternative scheduling design (also acceptable): upload private immediately after confirmation, then let YouTube publish at `publishAt`. Because the video is uploaded before the scheduled time, the gate must pass at upload time, and if approval is invalidated before `publishAt`, the dashboard must call `videos.update` to keep it private / remove `publishAt`, or delete only with Owner confirmation.
3. Upload bytes from storage (stream). Handle resumable retries.
4. Save returned video id; status PROCESSING; poll `videos.list?part=status,processingDetails` until processed or failed.
5. Thumbnail: `thumbnails.set` (custom thumbnails require a verified channel; if it fails with 403, record warning and continue).
6. First comment (optional, if enabled in settings): `commentThreads.insert` with the channel as author. If it fails, show "post first comment manually" with copy button.
7. Mark PUBLISHED when public (or when publishAt reached and privacy becomes public, detected by sync). URL: `https://www.youtube.com/shorts/{videoId}`.

**Limits** (verified): title ≤ 100 chars; description ≤ 5,000 chars; neither may contain `<` or `>`; tags total ≤ 500 characters. Max file size 256 GB; MIME `video/*`.

**Native sync**: list channel uploads via `channels.list?part=contentDetails` (uploads playlist) then `playlistItems.list` (1 unit each), then `videos.list` for details/statistics. Import unknown video ids as `IMPORTED_NATIVE`.

**Analytics**: YouTube Data API `statistics` (views, likes, comments) for simple counts; YouTube Analytics API for watch time, average view duration, subscribers gained (Phase 3).

**Errors**: 401 → refresh token once, else mark EXPIRED; 403 `quotaExceeded` → postpone to next quota day and notify; 403 `forbidden` → show permission problem; 5xx → retry with exponential backoff (max 5).

### 8.3 Meta: Facebook Reels (Pages)

**Setup**: Meta app (type Business), Facebook Login for Business, redirect `{APP_URL}/api/connections/meta/callback`. Business verification may be required for advanced access.

**Permissions** (verified for Reels publishing): `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`. For insights: `read_insights` (video insights reference also lists `pages_manage_engagement`). Request Instagram permissions in the same login if IG is linked.

**Tokens**: exchange short-lived user token for long-lived user token (about 60 days) server-side; get Page access tokens from `/me/accounts`. Page tokens obtained from a long-lived user token do not have an expiration date, but are invalidated if the user changes password, removes the app, or permissions change. Store encrypted; check validity daily with `/debug_token`.

**Limits** (verified): Reels API is limited to **30 API-published posts within a 24-hour moving period**, enforced on `POST /{page_id}/video_reels`. Specs: aspect ratio 9:16; recommended 1080×1920, minimum 540×960; duration **3 to 90 seconds**. Scheduling: `scheduled_publish_time` must be more than 10 minutes in the future and within 29 days; `video_state` must be `SCHEDULED`.

**Publish flow**:
1. Gate check.
2. Check internal 24 h counter for this Page (< 30, keep a safety margin, e.g. stop at 25).
3. Initialize: `POST /{page_id}/video_reels` with `upload_phase=start` → returns `video_id` and upload URL.
4. Upload: send the file to the returned rupload URL (header `Authorization: OAuth {page_token}`, `offset: 0`, `file_url: {signed public URL}` or binary upload).
5. Poll `GET /{video_id}?fields=status` until `uploading_phase`/`processing_phase` complete.
6. Finish: `POST /{page_id}/video_reels` with `video_id`, `upload_phase=finish`, `video_state=PUBLISHED` (or `SCHEDULED` + `scheduled_publish_time`, or `DRAFT`), `description`, `title`.
7. Poll status until `publishing_phase.status = completed`; save permalink.
8. Optional: read copyright check result (needs `pages_read_engagement`; may take a few minutes) and show it on the post.
9. Custom cover: supported by the API (cover upload step); implement if documented parameters are confirmed during build, otherwise cover is set manually.

**Native sync**: `GET /{page_id}/video_reels` lists reels on the Page; import unknown ids.

**Insights**: `GET /{video_id}/video_insights` with metrics such as `blue_reels_play_count`, `fb_reels_total_plays` (definitions differ: with/without replays).

**App review note**: for Tanvir's own Pages, users who have a role on the Meta app can grant permissions while the app is in development mode; serving other businesses' accounts requires Advanced Access and App Review. (This was inferred from Meta's access-level documentation in the architecture report; confirm during build.)

### 8.4 Meta: Instagram Reels

**Account**: Instagram professional (Business or Creator) account. With Facebook Login, it must be linked to a Facebook Page.

**Permissions** (verified, Instagram API with Facebook Login): `instagram_basic`, `instagram_content_publish`, `pages_read_engagement` (plus `ads_management`, `ads_read` if the Page role came via Business Manager). Insights: `instagram_manage_insights`. With Instagram Login: `instagram_business_basic`, `instagram_business_content_publish`, `instagram_business_manage_insights`. Prefer **Instagram API with Facebook Login** so one Meta connection covers FB Pages and IG accounts.

**Limits** (verified): **100 API-published posts within a 24-hour moving period** per IG account, enforced on `POST /{ig_id}/media_publish`. Check usage with `GET /{ig_id}/content_publishing_limit`. (Note: the carousel subsection of the same page still says "50 published posts within a 24-hour period"; treat 100 as the current limit but read the live limit from `content_publishing_limit`.) Reels specs: 3 seconds minimum, up to 15 minutes; max file 300 MB; 23–60 fps; AAC audio; 9:16 recommended. Caption max 2,200 characters, 30 hashtags, 20 @ tags. Containers expire if not published within 24 hours.

**Publish flow**:
1. Gate check; check `content_publishing_limit`.
2. Create container: `POST /{ig_id}/media` with `media_type=REELS`, `video_url={publicly reachable signed URL of approved file}`, `caption`, `share_to_feed`, and `cover_url` (public URL) or `thumb_offset` (ms). If both cover_url and thumb_offset are set, cover_url wins. Alternatively resumable upload: `upload_type=resumable` then `POST https://rupload.facebook.com/ig-api-upload/{version}/{container_id}`.
3. Poll `GET /{container_id}?fields=status_code` once per minute, up to 5 minutes (longer with backoff up to ~15 min): `IN_PROGRESS`, `FINISHED`, `ERROR`, `EXPIRED`, `PUBLISHED`.
4. Gate check again (container processing takes time).
5. Publish: `POST /{ig_id}/media_publish` with `creation_id={container_id}`.
6. Read `permalink` from `GET /{media_id}?fields=permalink,media_product_type`; save.
- Instagram API has **no native scheduling** for publishing; scheduled IG posts are held by the dashboard and published by the `publish-due` job at the scheduled time (gate re-checked then).
- Signed URLs given to Meta must be valid long enough for download (e.g. 1 hour) and point to the exact approved file.

**Native sync**: `GET /{ig_id}/media?fields=id,caption,media_type,media_product_type,permalink,timestamp,thumbnail_url`; import reels not created by the dashboard.

**Insights**: `GET /{media_id}/insights?metric=views,reach,likes,comments,shares,saved,total_interactions,ig_reels_avg_watch_time`. `impressions` is deprecated for media created after 2 July 2024.

### 8.5 TikTok (manual only)

Verified: unaudited API clients can only post with `SELF_ONLY` visibility, and TikTok's content-sharing guidelines say apps intended for a limited internal group/private use are not acceptable for audit, explicitly listing "a utility tool to help upload contents to the account(s) you or your team manages" as not acceptable. Therefore the dashboard **does not integrate TikTok posting APIs**.

Manual helper (per TikTok post):
1. Show approval card and hash; block if approval invalid.
2. Download approved `final.mp4` and cover (short-lived signed URL).
3. Copy buttons: caption, hashtags, caption + hashtags, first comment.
4. Link to TikTok upload page.
5. "Mark as posted": URL required (must match `tiktok.com`), posted time, note. Saved with source `MANUAL_MARKED`.
TikTok stats: manual entry only.

### 8.6 GitHub (repo sync, Actions fallback)

- Use a **GitHub App** installed on the private repo (preferred) or a fine-grained PAT with contents read/write, actions read/write, metadata read. Store credentials encrypted.
- Webhook: push, workflow_run events.
- Fallback dispatch: dashboard calls `POST /repos/{owner}/{repo}/actions/workflows/backup-render.yml/dispatches` with inputs `{ "jobId": "...", "videoCode": "...", "specVersion": 2, "specPath": "specs/..." }`. The workflow renders, uploads outputs to dashboard storage through the node API (Actions uses a node token stored as a GitHub secret) or commits results to the repo (section 9), then calls the callback webhook.
- Laptop offline detection uses heartbeats sent to the dashboard; if the laptop only writes heartbeat files to the repo, the dashboard reads those via sync (section 9).

### 8.7 Object storage

- Private buckets: `renders/`, `covers/`, `assets/`, `sounds/`, `licenses/`, `packages/`.
- Browser playback via signed URLs (≤ 15 min). Platform fetch URLs (IG `video_url`, `cover_url`) signed for ≤ 1 h.
- Upload from nodes via signed PUT URLs.
- Never overwrite a stored render; every render gets a unique key. This protects hash integrity.
- Compute SHA-256 server-side on upload completion.

---


## 9. GitHub repo sync contract

The private repo (working name `story-videos`) remains the link between agents, laptop and Actions. The dashboard is the system of record for **status, approvals and posts**; the repo is the system of record for **render inputs** (specs, assets, sounds, templates). Approvals are **never** stored in or read from the repo.

### 9.1 Folder layout

```text
story-videos/
  schemas/scene-spec.schema.json
  pages/<page-slug>/page.json            # page config mirror (dashboard writes)
  specs/<page-slug>/<video-id>/scene.v<version>.json
  assets/characters/  assets/props/  assets/fonts/
  assets/audio/                          # + licenses.json (key -> license info)
  remotion/
  scripts/render.ps1  scripts/validate.ts  scripts/dashboard-client.*
  status/nodes/laptop.json               # laptop heartbeat written by laptop
  status/renders/<video-id>/v<version>/<node>-<attempt>.json
  renders/<video-id>/v<version>/...      # optional: small outputs; large mp4 via dashboard storage or release assets
  packages/<video-id>/<platform>.json
  .github/workflows/backup-render.yml  weekly-stats.yml  validate-specs.yml
```

### 9.2 Direction of sync

| Data | Writer | Reader | Rule |
|---|---|---|---|
| Scene specs | Agents (commit), dashboard (commit on save if write-back enabled) | Dashboard, laptop, Actions | New file `scene.vN.json` = new spec version. Existing versions are immutable; modifying a committed version is ignored and flagged. |
| Beat sheets | Agents / dashboard | both | Optional `specs/<page>/<video-id>/beatsheet.vN.md` |
| Packages | Agents / dashboard | both | Dashboard wins on conflict if edited in dashboard later; conflicts shown to Editor |
| Render status files | Laptop, Actions | Dashboard | Create Render/RenderJob updates |
| Heartbeat file | Laptop | Dashboard | Update node heartbeat if newer than last received |
| Render outputs | Laptop, Actions | Dashboard | Upload to dashboard storage via node API (preferred) or committed/released in repo; dashboard downloads and hashes |
| Page config | Dashboard | agents | Mirror only |
| Approvals / confirmations | Dashboard only | — | Never in repo |

### 9.3 Status file formats

Heartbeat `status/nodes/laptop.json`:
```json
{ "node": "tanvir-laptop", "sentAt": "2027-01-03T20:00:05Z", "agentVersion": "1.0.0", "lastRunResult": "ok", "freeDiskMb": 120000 }
```

Render status `status/renders/MW-2027-003/v2/laptop-1.json`:
```json
{
  "jobId": "job_1",
  "videoId": "MW-2027-003",
  "specVersion": 2,
  "node": "laptop",
  "attempt": 1,
  "status": "succeeded",
  "startedAt": "2027-01-03T20:01:00Z",
  "finishedAt": "2027-01-03T20:06:30Z",
  "output": { "path": "renders/MW-2027-003/v2/final.mp4", "sha256": "3b1f...e9", "cover": "renders/MW-2027-003/v2/cover.png" },
  "qc": { "durationSec": 36.0, "width": 1080, "height": 1920, "fps": 30, "hasAudio": true },
  "error": null
}
```
`status` values: `started`, `succeeded`, `failed`.

### 9.4 Sync algorithm

1. Trigger: GitHub push webhook or 15-minute poll. Use `SyncCursor` with last processed commit SHA; compare commits.
2. For each changed path, route by pattern above. Validate specs; invalid specs are stored with errors and shown in the spec editor.
3. Idempotent: reprocessing the same commit changes nothing.
4. If a synced spec is newer than the dashboard's latest version, create the version (source REPO) and apply invalidation rules (4.5).
5. Dashboard write-back commits use message `dashboard: <action> <video-id> v<version>` and author "Video Dashboard"; the sync ignores its own commits to avoid loops.
6. Sync errors are stored on the GitHub connection and shown on Connections; notify Owner after 3 consecutive failures.

### 9.5 Laptop changes needed (outside dashboard scope, but contract)

- Send heartbeat to `POST /api/nodes/v1/heartbeat` (and/or keep writing the repo file).
- Claim jobs from the dashboard or keep pulling specs from repo; in repo mode, report results via status files.
- Upload `final.mp4` to dashboard storage using signed URLs, or commit/release to repo.
- Report SHA-256.

---

## 10. Security

### 10.1 Authentication and sessions
- Invite-only login (email magic link, Google). Disabled users lose access immediately.
- Secure, httpOnly, sameSite=lax cookies. CSRF protection on mutations.
- Re-authentication (≤ 15 min) for approvals, publish confirmations, flag grants, key/token creation, connection changes, ownership transfer.
- Optional TOTP 2FA for Owner/Admin (Phase 3).

### 10.2 Authorization
- Central `authorize(actor, action, resource)` function used by every route handler, server action and job. Deny by default.
- Page-scoped roles (Reviewer) limited by `PageMember`.
- Agent keys: hashed (SHA-256) storage, prefix lookup, scopes, optional page restriction, expiry, revocation; last-used timestamp. Agent requests pass through a denylist middleware for approval/publish routes.
- Node tokens: separate prefix, limited to node endpoints.

### 10.3 Secrets and encryption
- Platform tokens encrypted with AES-256-GCM using `TOKEN_ENCRYPTION_KEY` (32 bytes, base64). Support key rotation via `TOKEN_ENCRYPTION_KEY_PREVIOUS`.
- Secrets only in environment variables; never sent to the client.
- Signed URLs for all media.

### 10.4 Approval gating (server-side invariants)
- Approval rows can only be created by a session-authenticated human with approval rights.
- Publish jobs must load confirmation + approval and recompute file hash; any failure aborts.
- Database constraint/trigger (optional but recommended): none needed if service layer is the only writer; add tests instead.

### 10.5 Audit and logging
- Append-only audit log (3.17). Structured logs with request ids; redact tokens, keys, emails in logs where not needed.

### 10.6 Required security tests (must pass before Phase 2 publishing is enabled)
1. Agent key calling approve → 403; no approval row created.
2. Agent key calling publish confirmation / publish / mark-posted → 403.
3. Editor/Reviewer/Viewer calling approve → 403.
4. Admin without `canApprove` → 403; after Owner grants flag → allowed.
5. Admin without `canPublish` → cannot confirm publish.
6. Approval with wrong `expectedSha256` → 409, no approval.
7. After approval, new spec version → approval invalidated, video IN_REVIEW, scheduled posts cancelled.
8. After approval, stored file replaced (simulated) → hash re-check fails; approve disabled; publish blocked.
9. Scheduled post whose approval was invalidated before its time → not sent; status FAILED `APPROVAL_INVALID`.
10. Packaging edited after confirmation → confirmation cancelled; post not sent.
11. Manual "mark as posted" on video without valid approval → blocked.
12. System job cannot create approvals (no code path; test service function rejects SYSTEM actor).
13. Webhook with invalid signature → 401; replayed delivery id → ignored.
14. Node token calling UI endpoints → 403.
15. Unauthenticated access to any API → 401; media URLs not publicly listable.

### 10.7 Other
- Rate limiting on login, agent API, node API.
- Content Security Policy; no inline scripts except framework needs.
- Dependency updates; `npm audit` in CI.
- Backups: see 12.5.

---

## 11. Notifications

Channels: in-app (always available), email (Resend, Postmark or SMTP), optional Telegram bot (Phase 3). Each user chooses channels per event. Language follows the user's locale.

| Event | Default recipients | Default channels |
|---|---|---|
| Video ready for review | Owner | in-app, email |
| Changes requested | assigned Editor, agent label (in-app only) | in-app |
| First check completed | Owner | in-app |
| Approved / approval invalidated | Owner, Editors of page | in-app, email (invalidated) |
| Render failed | Owner, Editors | in-app, email |
| Laptop offline ≥ threshold / fallback dispatched | Owner | in-app, email |
| Outputs differ between laptop and Actions | Owner | in-app |
| Publish confirmation needed (planned date ≤ 1 day) | Owner | in-app, email |
| Post published / failed | Owner, Editors | in-app; email on failure |
| Manual TikTok post due | Owner, Editors | in-app |
| Connection expiring (< 7 days) / expired | Owner, Admin | in-app, email |
| Native post imported without approval | Owner | in-app |
| Sync failures (3 in a row) | Owner | in-app |
| Weekly report ready | Owner | in-app, email |
| Invite | invitee | email |

Daily digest option instead of instant emails.

---

## 12. Non-functional requirements

### 12.1 Performance
- Page loads (server response) < 1 s p95 for lists up to 1,000 videos; calendar month view < 1.5 s.
- Video review player starts playback < 3 s on a normal connection (use HTTP range requests via signed URLs).
- Hash computation streamed; a 50 MB file hashed < 2 s on server.
- Pagination everywhere; indexes as in schema.

### 12.2 Reliability
- Jobs idempotent and retryable; publish jobs use locks per post to prevent double posting.
- Webhook processing idempotent by delivery id.

### 12.3 Responsive and accessible
- Works on desktop, tablet and iPad (Tanvir uses an iPad Pro) and phones. Review screen usable on iPad: player + comments stacked on narrow screens.
- WCAG 2.1 AA: keyboard navigation, visible focus, labels, contrast in dark theme, status not conveyed by color alone, captions not needed (videos are voiceless) but provide text summary of story on review screen.
- Drag-and-drop has keyboard alternative.

### 12.4 Internationalization
- `en` default, `bn` full translation including statuses, errors, emails. Bengali font: Noto Sans Bengali. Dates localized; Bengali digits optional (default Latin digits).
- User content (titles, captions) stored as written, any language.

### 12.5 Backups and retention
- Daily automated Postgres backups (provider feature) with at least 7 days retention; monthly export stored separately.
- Storage versioning or no-overwrite policy for renders.
- Audit log retained indefinitely.
- Document restore procedure in README.

### 12.6 Browser support
- Latest Chrome, Edge, Firefox, Safari (desktop and iPadOS).

---

## 13. Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `APP_URL` | yes | Public base URL |
| `DATABASE_URL` | yes | Postgres connection (pooled) |
| `DIRECT_URL` | if provider requires | Direct connection for migrations |
| `AUTH_SECRET` | yes | Auth.js secret |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | yes | Google sign-in |
| `EMAIL_SERVER` / `RESEND_API_KEY` | yes | Magic links and notification email |
| `EMAIL_FROM` | yes | Sender address |
| `OWNER_EMAIL` | yes | Seed Owner account (Tanvir) |
| `STORAGE_PROVIDER` | yes | `supabase` or `r2` |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `STORAGE_BUCKET` | if Supabase | Storage |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | if R2 | Storage |
| `TOKEN_ENCRYPTION_KEY` | yes | AES-256-GCM key (base64, 32 bytes) |
| `TOKEN_ENCRYPTION_KEY_PREVIOUS` | no | Rotation |
| `CRON_SECRET` | yes | Protect cron routes |
| `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY` | if Inngest | Jobs |
| `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_APP_INSTALLATION_ID` | Phase 1 (sync) | Repo access |
| `GITHUB_TOKEN` | alternative | Fine-grained PAT |
| `GITHUB_REPO_OWNER`, `GITHUB_REPO_NAME`, `GITHUB_REPO_BRANCH` | Phase 1 | Repo location |
| `GITHUB_WEBHOOK_SECRET` | Phase 1 | Webhook verification |
| `ACTIONS_CALLBACK_SECRET` | Phase 1 | Actions callback verification |
| `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET` | Phase 2 | YouTube API OAuth (can reuse sign-in client if configured) |
| `META_APP_ID`, `META_APP_SECRET` | Phase 2 | Meta Graph API |
| `META_GRAPH_API_VERSION` | Phase 2 | e.g. current version string |
| `META_WEBHOOK_VERIFY_TOKEN` | optional | Meta webhooks |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | optional | Telegram notifications |
| `DEFAULT_TIMEZONE` | no | Default `Europe/Budapest` |
| `FALLBACK_HEARTBEAT_HOURS` | no | Default 12 |

Provide `.env.example` with all variables and comments.

---


## 14. Phased build plan

### Phase 1 — MVP (no platform APIs)

Scope: auth and roles, pages, calendars, ideas, beat sheets, spec editor + validation, render queue and nodes (heartbeat endpoint, fallback dispatch can be stubbed if GitHub not ready), manual render upload, review with timestamped comments and hash-bound approval, packaging editor, manual publishing helper for all platforms (download + copy + mark as posted), posted library, manual metrics, asset and sound libraries with licenses, GitHub repo sync (read specs/status, optional write-back), team, audit log, settings, in-app + email notifications, EN/BN UI, agent API (core endpoints).

Acceptance criteria:
- [ ] Owner can sign in; uninvited email cannot.
- [ ] Any number of pages can be created, each with its own cadence; cadence slot generation works for EVERY_N_DAYS and TIMES_PER_WEEK.
- [ ] Global and per-page calendars show videos; drag-to-reschedule works and is audit-logged; keyboard alternative works.
- [ ] Ideas board supports all statuses, assignment to page/slot creates a video, duplicate warning appears for similar titles.
- [ ] Beat sheets are versioned with history.
- [ ] Spec editor validates against section 7 schema + semantic rules; invalid specs cannot be queued for render.
- [ ] Render job lifecycle works: queue → node claim → upload → server hash → QC → RENDERED → IN_REVIEW.
- [ ] Heartbeat endpoint updates node health; fallback check marks jobs for Actions when heartbeat older than threshold or job failed (dispatch may be simulated if GitHub credentials absent, clearly labeled).
- [ ] Review screen plays video, supports frame step, timestamped comments, checklist, shows full SHA-256.
- [ ] Approval stores hash; changing spec or candidate render invalidates approval.
- [ ] Packaging editor enforces limits in 3.9.
- [ ] Manual kit available only with valid approval; "Mark as posted" requires URL and valid approval.
- [ ] Sound cannot be saved without license; spec referencing unlicensed sound fails validation.
- [ ] Agent API can create ideas/specs/packaging drafts and allowed status changes; approval/publish endpoints return 403 for agents.
- [ ] Audit log records all sensitive actions.
- [ ] All screens available in English and Bengali; dark theme default; usable on iPad and phone.
- [ ] Security tests 1–8, 10–12, 14, 15 of section 10.6 pass.

### Phase 2 — YouTube + Meta publishing and native sync

Scope: Connections screens and OAuth for YouTube and Meta; encrypted token storage; publish confirmation flow for API posts; YouTube upload (including scheduled publishAt), Facebook Reels upload, Instagram Reels container flow; status polling; failure handling and retry; rate-limit counters; scheduled publishing job; native post import by polling for YouTube, Facebook Page reels and Instagram media; linking imported posts to videos; token refresh and expiry notifications.

Acceptance criteria:
- [ ] Owner/Admin can connect YouTube channels and Meta Pages/IG accounts and map them to dashboard pages.
- [ ] Tokens stored encrypted; never returned by any API.
- [ ] Publish confirmation required; API upload happens only after gate passes; hash re-checked immediately before upload.
- [ ] YouTube scheduled posts uploaded private with publishAt; immediate posts use chosen privacy.
- [ ] Facebook scheduled posts use SCHEDULED with time > 10 min and < 29 days ahead; otherwise dashboard-held schedule.
- [ ] Instagram scheduled posts held by dashboard and published at time after gate re-check.
- [ ] Platform limits respected (FB 30/24 h, IG 100/24 h, YouTube upload quota); exceeding → post waits and Owner notified.
- [ ] Failures show platform error; retry and switch-to-manual available.
- [ ] Native posts appear in Posted library with "Posted natively" and can be linked; unapproved linked posts flagged.
- [ ] TikTok remains manual.
- [ ] Security tests 9 and 13 pass; all Phase 1 tests still pass.
- [ ] Test uploads done only to accounts Tanvir designates, with his approval, preferably as private/unlisted where the platform allows.

### Phase 3 — Analytics, agent API completion, extras

Scope: metrics collection from YouTube (Data + Analytics API), Facebook video insights, Instagram media insights; weekly snapshots and weekly report; analytics screens; agent change feed and calendar proposals; Telegram notifications; optional 2FA; optional Remotion Player preview; CSV exports.

Acceptance criteria:
- [ ] Weekly job stores snapshots with source and timestamp; missing metrics shown as "Unavailable".
- [ ] Per video/page/platform analytics render from stored snapshots.
- [ ] Agents can read weekly reports and change feed via API; still cannot approve/publish.
- [ ] Exports work.
- [ ] Full regression of security tests passes.

---

## 15. Seed data and test plan

### 15.1 Seed data (`prisma/seed.ts`, development only)

- Owner: Tanvir (email from `OWNER_EMAIL`).
- Demo users: one Admin, one Editor, one Reviewer, one Viewer (fake emails like `editor@example.test`).
- Pages from the master plan draft (names are proposals; handle availability unverified): Two Little Steps (two-little-steps), Mother's Warmth (mothers-warmth), One More Step (one-more-step), Quiet Father (quiet-father), Little Companion (little-companion), Same Little Home (same-little-home), The Lasting Light (the-lasting-light), Odd Pair Friends (odd-pair-friends), Gentle Years (gentle-years), Kindness Travels (kindness-travels). Cadence default EVERY_N_DAYS = 10, publish time 19:00 Europe/Budapest. Seed must also work if only 2–3 pages are active.
- Ideas: the sample story titles from the master plan per page (e.g. "একটিই ছাতা" / "One Umbrella", "আমার প্লেটের বড় অংশ" / "The Bigger Share on My Plate", "পড়ে যাওয়া কাগজ" / "The Falling Papers").
- Videos in several statuses to populate every screen.
- A sample spec (section 7.3) and a generated small test MP4 (black background, 1080×1920, 30 fps, 5 s, silent AAC) created by FFmpeg in the seed script.
- Sounds/assets with license records marked "SEED — not for production".
- One agent API key and one laptop node token printed once to the console.
- No fake analytics numbers: analytics seed is empty, UI shows "No data synced yet".

### 15.2 Test plan

- Unit (Vitest): spec validation rules, status transition table (every allowed/denied pair per role), approval validity function, hash computation, packaging limit checks, cadence slot generation, token encryption/decryption, permission matrix.
- Integration: API endpoints with session, agent and node auth; webhook signature verification; node claim concurrency.
- E2E (Playwright): login → create page → idea → beat sheet → spec → queue render → upload render → review → approve → package → confirm publish → manual mark posted; invalidation path; Bengali toggle; mobile viewport.
- Security: section 10.6.
- Platform integrations: mocked HTTP in CI; manual sandbox test with Tanvir's approval in Phase 2.
- Accessibility: automated axe checks on main screens.

---

## 16. Out of scope and open questions

### 16.1 Out of scope
- Rendering, mixing and QC computation inside the dashboard (done by laptop/Actions; dashboard verifies metadata and hash).
- TikTok API integration.
- Browser automation of any platform or Meta Muse.
- Automatic approval or publishing.
- Payments, ads, monetization, comment moderation.
- Multi-tenant use by other businesses (single workspace).

### 16.2 Open questions for Tanvir
1. Start with 2–3 pages or all 10? (Dashboard supports both.)
2. Posting cadence per page: one every 10 days or more frequent?
3. Hosting provider (Vercel?) and database/storage provider (Supabase or Neon + R2)?
4. Will the marketing team do a first check before your review? Should first check be required before approval?
5. Should any Admin ever be allowed to approve or confirm publishing (flags exist, default off)?
6. Should scheduled YouTube posts be uploaded to YouTube right after confirmation (private + publishAt) or uploaded at the scheduled time?
7. Should the dashboard write specs/packages back to the GitHub repo, or only read?
8. Will the laptop call the dashboard node API directly, or only exchange files through the repo?
9. Default language of on-screen text and packaging per page (master plan: Bengali main version, optional English variant)?
10. Email provider for notifications; Telegram wanted?
11. Domain name for the dashboard.

---

## 17. Sources (official documentation checked 31 December 2026)

- YouTube Data API, videos.insert (quota bucket: 1 unit per call, default 100 uploads/day; scopes): https://developers.google.com/youtube/v3/docs/videos/insert
- YouTube Data API quota calculator (default quotas, reset at midnight PT, thumbnails.set cost): https://developers.google.com/youtube/v3/determine_quota_cost
- YouTube quota and compliance audits (unverified projects not restricted to private): https://developers.google.com/youtube/v3/guides/quota_and_compliance_audits
- YouTube upload guide: https://developers.google.com/youtube/v3/guides/uploading_a_video
- YouTube Videos resource (title/description limits, publishAt rules): https://developers.google.com/youtube/v3/docs/videos
- YouTube commentThreads.insert (scope youtube.force-ssl): https://developers.google.com/youtube/v3/docs/commentThreads/insert
- YouTube thumbnails.set: https://developers.google.com/youtube/v3/docs/thumbnails/set
- YouTube Analytics and Reporting APIs: https://developers.google.com/youtube/analytics
- Instagram content publishing (permissions, 100 posts/24 h moving period, container statuses): https://developers.facebook.com/docs/instagram-platform/content-publishing
- Instagram media reference (Reels specs, caption limits, cover_url, thumb_offset, share_to_feed): https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media
- Instagram media insights (permissions, metrics): https://developers.facebook.com/docs/instagram-platform/reference/instagram-media/insights
- Instagram long-lived tokens (60 days, refresh): https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/business-login
- Facebook Reels publishing (permissions, 30 posts/24 h, specs, scheduling window, list reels): https://developers.facebook.com/docs/video-api/guides/reels-publishing
- Facebook long-lived tokens and Page tokens: https://developers.facebook.com/docs/facebook-login/guides/access-tokens/get-long-lived
- Facebook video insights: https://developers.facebook.com/docs/graph-api/reference/video/video_insights/
- TikTok content sharing guidelines (unaudited = SELF_ONLY; internal utility tools not acceptable): https://developers.tiktok.com/doc/content-sharing-guidelines

