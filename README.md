# Video Operations Dashboard

A **voiceless 2D story short-video operations dashboard** for Tanvir’s multi-page publishing pipeline (YouTube Shorts, Facebook/Instagram Reels, TikTok). The product goal is one place to plan, script, render, review, package, and **manually publish** vertical “little story” episodes across several themed pages—without platform APIs in Phase 1.

**Audience:** Owner/operators, editors, reviewers, and automation (agent API keys + a laptop render node). **Not** a public consumer app; it is an internal ops tool with invite-only access.

![Login screen (local dev)](docs/images/login.png)

![Overview (protected route; redirects to login when unsigned)](docs/images/overview.png)

Canonical requirements live in **[docs/VIDEO_DASHBOARD_SPEC.md](docs/VIDEO_DASHBOARD_SPEC.md)** (~2,400 lines). This README is the on-ramp; the spec is the contract.

---

## Core publishing rule

**Nothing ships without a human.**

1. A **candidate render** MP4 is hashed (SHA-256) and stored on the `Render` record.
2. A human (Owner or delegated approver) records an **approval** bound to that render ID and **exact file hash**.
3. **Publish confirmation**, **manual kit** download, and **mark as posted** all call `getValidApproval()`—if the file changes, approval is revoked/invalidated, or the candidate render changes, the gate fails.
4. **Agent API keys** cannot approve, revoke, reject, publish-confirm, or mark posted (`AGENT_FORBIDDEN` actions and path guards in `src/lib/agent-auth.ts`). Agents may draft specs, packaging, comments, and limited status transitions only.

Approval invalidation on re-render is covered by Vitest security tests in `tests/security/approval-gating.test.ts`.

---

## Features by screen

| Screen | Route | What you can do (Phase 1) |
| --- | --- | --- |
| **Overview** | `/overview` | Counts for review queue and ready-to-publish; render node heartbeat summary; recent audit lines |
| **Calendar** | `/calendar` | Global drag-and-drop schedule; move slots via API |
| **Ideas** | `/ideas` | Kanban-style idea list; create ideas (duplicate title warning) |
| **Production** | `/production` | Videos in active production statuses |
| **Review** | `/review`, `/review/[code]` | Queue + per-video review player, SHA-256 display, timecoded comments, approve / request changes / reject |
| **Video workspace** | `/videos/[code]` | Beat sheet editor, JSON spec editor (Ajv validation), storyboard-style shot list, render job queue actions |
| **Publishing** | `/publishing` | Videos approved/packaged awaiting manual post |
| **Post detail** | `/posts/[id]` | Per-platform manual kit (download paths / captions) + mark posted (gated) |
| **Posted** | `/posted` | Posted library (metrics empty until sync) |
| **Analytics** | `/analytics` | Empty state (“No data synced yet”) |
| **Assets / Sounds** | `/assets`, `/sounds` | Licensed asset/sound catalogs (license required on create) |
| **Pages** | `/pages`, `/pages/[slug]/calendar` | Social “pages” (series), cadence metadata, generate calendar slots |
| **Connections** | `/connections` | GitHub repo link + manual inbound sync (no write-back in Phase 1) |
| **Team** | `/team` | Read-only user list |
| **Audit** | `/audit` | Sensitive action log (Owner-focused) |
| **Settings** | `/settings` | Read-only settings keys list |

Locales: **English** and **Bengali** (`next-intl`). Default dark theme.

---

## Architecture

Phase 1 is **manual publishing**: humans upload to platforms outside the app. The dashboard owns workflow, files, hashes, and audit—not platform OAuth yet.

```mermaid
flowchart TB
  subgraph people ["Operators"]
    Owner[Owner / Reviewer browser]
    AgentProc[Agent scripts]
  end

  subgraph hosted ["Dashboard (Next.js on Grok Build or local)"]
    UI[App Router UI + API routes]
    PG[(PostgreSQL)]
    Store[Local file storage + HMAC media URLs]
    UI --> PG
    UI --> Store
  end

  subgraph automation ["Automation"]
    Laptop[Laptop render node]
    GHA[GitHub Actions fallback]
    GH[GitHub repo specs]
  end

  subgraph platforms ["Platforms Phase 1 manual"]
    YT[YouTube Shorts]
    Meta[FB / IG Reels]
    TT[TikTok]
  end

  Owner --> UI
  AgentProc -->|Bearer vk_agent_* /api/agent/v1| UI
  Laptop -->|Bearer vk_node_* /api/nodes/v1| UI
  GH -->|webhook + inbound sync| UI
  GHA -.->|cron detects offline laptop| UI
  Owner -->|download kit + upload| YT
  Owner --> Meta
  Owner --> TT
```

**Render path:** Editor queues a job → laptop node claims via `jobs/next` → renders Remotion/spec → uploads via `upload-url` + `complete` → video moves to `RENDERED` / `IN_REVIEW`. If the laptop misses heartbeats (`FALLBACK_HEARTBEAT_HOURS`), `POST /api/cron/render-fallback` can mark fallback dispatch to **GitHub Actions** (simulated/stub in Phase 1—wire real workflow in deploy).

**GitHub:** Inbound import of spec files from a configured repo; webhook dedupes on `X-GitHub-Delivery`. No push/write-back yet ([DEVIATIONS.md](DEVIATIONS.md)).

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15 App Router, TypeScript, Tailwind CSS |
| i18n | next-intl (`en`, `bn`) |
| Database | PostgreSQL + Prisma 6 (`db push` + seed) |
| Auth (local) | Auth.js (NextAuth): Google/email when configured; **dev credentials** when allowed |
| Auth (hosted) | Grok Bot private app gate + `cursor/identity` JWT (no app login form) |
| Storage | Local disk (`STORAGE_PROVIDER=local`) with signed `/api/media` URLs |
| Validation | Ajv JSON Schema for scene specs (`schemas/scene-spec.schema.json`) |
| Tests | Vitest (security + unit), Playwright e2e |
| Hosted DB | `cursor-app.json` → platform `DATABASE_URL` on Grok Build |

---

## Repository layout

```text
dashboard/
├── cursor/                 # Grok Build identity helper (do not edit identity.ts)
├── cursor-app.json         # Hosted app: postgres database
├── docs/
│   ├── VIDEO_DASHBOARD_SPEC.md
│   └── images/             # README screenshots
├── messages/               # en.json, bn.json
├── prisma/
│   ├── schema.prisma       # Full data model
│   ├── seed.ts             # Rich dev seed (demo pages, videos, keys)
│   └── seed-minimal.ts     # Hosted bootstrap (org setting only)
├── schemas/scene-spec.schema.json
├── scripts/ensure-db.ts    # prisma db push + minimal seed (build/start/hosted)
├── src/
│   ├── app/
│   │   ├── [locale]/(dash)/   # Dashboard pages
│   │   ├── [locale]/login/
│   │   └── api/               # REST: agent, nodes, videos, webhooks, cron, …
│   ├── components/         # UI (calendar, spec editor, review, …)
│   ├── lib/                # Auth, approval, storage, agent router, hosted gate
│   └── server/
│       ├── services/       # Domain logic (render, publish, approval, sync)
│       └── github/         # Inbound GitHub sync
├── tests/
│   ├── security/           # Approval gating + API auth tests (spec §10.6 subset)
│   ├── unit/
│   └── e2e/
├── PHASE1_CHECKLIST.md
├── DEVIATIONS.md
└── .env.example
```

---

## Data model (summary)

**Tenancy:** `User` → `PageMember` → **`Page`** (a series/brand). Each page has cadence, timezone, and optional `PlatformAccount` rows (handles; API off in Phase 1).

**Creative pipeline:**

- **`Idea`** → **`Video`** (`code` like `MW-2027-003`, `VideoStatus` workflow)
- **`BeatSheet`** (versioned) + **`SceneSpec`** (versioned JSON)
- **`RenderJob`** / **`Render`** (file + SHA-256)
- **`Approval`** (human decision + hash binding)
- **`Package`** per platform (title, description, tags—packaging limits enforced)
- **`PlatformPost`** + manual kit / mark posted

**Ops:** `RenderNode`, `ApiKey`, `Connection`, `WebhookDelivery`, `AuditLog`, `Setting`, assets/sounds with **`License`**.

### Video status workflow

Agents may only drive a **subset** of transitions (`src/server/services/video-transition.ts`). Humans use UI/API for approve, packaging, publish confirmation, and posted states.

```mermaid
stateDiagram-v2
  [*] --> PLANNED
  PLANNED --> IDEA
  IDEA --> SCRIPT: agent OK
  SCRIPT --> SPEC_READY: agent OK
  SPEC_READY --> RENDER_QUEUED: queue render
  RENDER_QUEUED --> RENDERING: node claims
  RENDERING --> RENDERED: complete
  RENDERING --> RENDER_FAILED: fail
  RENDER_FAILED --> RENDER_QUEUED: retry
  RENDERED --> IN_REVIEW: agent or human
  IN_REVIEW --> APPROVED: human only
  IN_REVIEW --> CHANGES_REQUESTED: human
  IN_REVIEW --> REJECTED: human
  CHANGES_REQUESTED --> SCRIPT: agent OK
  APPROVED --> PACKAGED: packaging
  PACKAGED --> PUBLISH_CONFIRMED: human publish confirm
  PUBLISH_CONFIRMED --> PARTIALLY_POSTED: mark posted per platform
  PARTIALLY_POSTED --> POSTED: all platforms posted
  note right of APPROVED
    Approval SHA-256 must match candidate render
  end note
  ON_HOLD --> ARCHIVED: optional side paths
```

---

## Run locally on Windows

Local dev uses **NextAuth only**. You do **not** need Grok Bot, `CURSOR_APP_ID`, or identity headers on `localhost`.

### Prerequisites

- **Node.js 20 LTS** (or 22): `node -v`
- **PostgreSQL** — Docker Desktop, native Windows install, or [Neon](https://neon.tech) URL
- **Git**

### 1. Clone and install

```powershell
git clone https://github.com/tanvir-pr/dashboard.git
cd dashboard
npm install
```

### 2. Postgres (Docker example)

```powershell
docker run -d --name vd-postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=vdashboard -p 5432:5432 postgres:16
```

### 3. Environment

```powershell
copy .env.example .env
```

Edit `.env`. Minimum for local dev:

| Variable | Required local | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | **Yes** | Prisma Postgres connection string |
| `DIRECT_URL` | **Yes** | Same as `DATABASE_URL` for migrations/push |
| `AUTH_SECRET` | **Yes** | NextAuth JWT/session encryption (random string) |
| `NEXTAUTH_URL` | **Yes** | `http://localhost:3000` |
| `APP_URL` | Recommended | Public base URL for links (`http://localhost:3000`) |
| `ALLOW_DEV_CREDENTIALS` | **Yes** (local) | `true` to enable seeded email/password login |
| `OWNER_EMAIL` | Recommended | Email for seeded owner row (default seed uses `owner@example.test`) |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | No | Google OAuth sign-in |
| `EMAIL_FROM` / `EMAIL_SERVER` / `RESEND_API_KEY` | No | Magic-link email (optional locally) |
| `STORAGE_PROVIDER` | Default `local` | Phase 1 local disk storage |
| `STORAGE_LOCAL_PATH` | Default `./storage` | Render and media files |
| `TOKEN_ENCRYPTION_KEY` | For encrypted fields | 32-byte base64; needed if using connection token features |
| `TOKEN_ENCRYPTION_KEY_PREVIOUS` | No | Key rotation |
| `CRON_SECRET` | No local | Bearer secret for `GET /api/cron/render-fallback` |
| `GITHUB_*` | No | Inbound GitHub sync + webhook |
| `ACTIONS_CALLBACK_SECRET` | No | Future Actions callback |
| `DEFAULT_TIMEZONE` | Default `Europe/Budapest` | Cadence / slot generation |
| `FALLBACK_HEARTBEAT_HOURS` | Default `12` | Laptop offline threshold |

**Do not set locally:** `CURSOR_APP_ID`, `BOOTSTRAP_OWNER_EMAIL` (hosted Grok Build only).

### 4. Database and run

```powershell
npm run db:push
npm run db:seed
npm run dev
```

Open **http://localhost:3000/en/login**

### 5. Dev owner login

With `ALLOW_DEV_CREDENTIALS=true` after seed:

| Field | Value |
| --- | --- |
| Email | `owner@example.test` (unless you changed `OWNER_EMAIL` before seeding) |
| Password | `password123` |

Then go to **http://localhost:3000/en/overview**. The seed also prints a one-time **agent API key** and **node token** in the console—save them if you test automation.

---

## Hosted deploy (Grok Build)

Published app: **https://video-ops-dashboard.apps.grok.bot** (private—only signed-in Grok Bot viewers with access).

| Topic | Detail |
| --- | --- |
| Database | `cursor-app.json` requests Postgres; platform sets `DATABASE_URL` at build/runtime |
| Sign-in | Grok Bot gate + `cursor/identity` header; dashboard provisions a `User` row |
| First Owner | Set app secret **`BOOTSTRAP_OWNER_EMAIL`** (or `OWNER_EMAIL`) to your Grok Bot email in [Apps → App Secrets](https://cursor.com/dashboard/apps/security/secrets) before first use on an empty database |
| Dev passwords | `ALLOW_DEV_CREDENTIALS` must stay **false** in production (`NODE_ENV=production`) |
| Migrations | `ensureDatabase()` runs on build/start/instrumentation (`prisma db push` + minimal seed) |
| Webhooks / Slack | **Cannot** reach a private app; only signed-in browser/API traffic passes the gate |

App settings: [dashboard for video-ops-dashboard](https://cursor.com/dashboard/apps/video-ops-dashboard.apps.grok.bot).

---

## Agent API quick reference

- **Base:** `POST/GET/PATCH/PUT` → `/api/agent/v1/...`
- **Auth:** `Authorization: Bearer vk_agent_<prefix>_<secret>` (prefix shown at seed)
- **Identity:** `/api/agent/v1/me` → scopes and page allowlist
- **Implemented routes** (see `src/lib/agent-router.ts`): `pages`, `calendar`, `calendar/proposals`, `ideas`, `videos` (+ beat-sheets, specs, status, render-requests, packages, comments), `assets`, `sounds`, `changes`, `analytics/weekly` (stub)
- **Forbidden:** Any path touching approve, publish-confirmation, revoke, reject, mark-posted, team, connections, api-keys—agents get **403**

Scopes are enforced per route (`requireAgentScope` / `authorize`).

---

## Render node API quick reference

- **Base:** `/api/nodes/v1/...`
- **Auth:** `Authorization: Bearer vk_node_<token>` (printed once at seed)
- **Typical loop:** `heartbeat` → `jobs/next` → `jobs/:id/progress` → `jobs/:id/upload` (multipart `video` + `cover`) → `jobs/:id/complete` (or `fail`)
- **Human-only:** Approvals and publishing remain on the dashboard UI

### Windows laptop render node (RTX 4050)

Repo path on Tanvir's machine: `E:\video editing dashboard` (quote paths everywhere).

```powershell
cd "E:\video editing dashboard\render"
npm install
npx remotion browser ensure
$env:DASHBOARD_URL = "https://video-ops-dashboard.apps.grok.bot"   # or local APP_URL
$env:NODE_TOKEN = "vk_node_..."                                     # from seed / Settings
$env:STORY_VIDEO_OUTPUT_ROOT = "D:\StoryVideos"                       # optional local copy

# One-shot cycle (heartbeat + claim + render + upload):
powershell -ExecutionPolicy Bypass -File ".\powershell\render.ps1" -RepoRoot "E:\video editing dashboard"

# Task Scheduler: logon + daily 21:00, start when available (run if missed):
powershell -ExecutionPolicy Bypass -File ".\powershell\register-scheduled-task.ps1" -RepoRoot "E:\video editing dashboard"

# Remove task:
powershell -ExecutionPolicy Bypass -File ".\powershell\unregister-scheduled-task.ps1"
```

**Render workspace:** Remotion composition `StoryVideo` reads the scene-spec JSON (`schemas/scene-spec.schema.json`). CLI: `npm run render -- --spec path\to\scene.json --out out`. Samples: `render/samples/`.

**GitHub Actions fallback:** `.github/workflows/backup-render.yml` (dispatch with `jobId`, `videoCode`, `specVersion`, `specPath`). Requires repo secrets `DASHBOARD_URL`, `NODE_TOKEN`, `ACTIONS_CALLBACK_SECRET`.

---

## Testing

```bash
npm test              # prisma seed + Vitest (security + unit)
npm run test:e2e      # Playwright (needs dev server / CI config)
npm run build         # production build check
npm run lint          # ESLint
```

Security tests map to spec §10.6 Phase 1 subset ([PHASE1_CHECKLIST.md](PHASE1_CHECKLIST.md)).

---

## Phase roadmap

### Phase 1 — **shipped** (this repo on `main`)

Manual publishing, approval hash gates, render queue + laptop node, inbound GitHub sync, agent API (no approve/publish), EN/BN UI, audit, Vitest security tests, Playwright smoke. See [PHASE1_CHECKLIST.md](PHASE1_CHECKLIST.md).

**Partial / deferred within Phase 1:** production cron wiring for render fallback, GitHub write-back, team invite UI, native metrics, review checklist UI—listed in checklist and [DEVIATIONS.md](DEVIATIONS.md).

### Phase 2 — YouTube + Meta

OAuth connections, encrypted tokens, API uploads (YouTube, Facebook/Instagram Reels), scheduled publishing workers, native post import, rate limits—TikTok stays manual. See spec §14 Phase 2.

### Phase 3 — Analytics & extras

Platform metrics snapshots, weekly reports, analytics screens, agent change feed hardening, notifications (e.g. Telegram), optional 2FA, Remotion Player preview, CSV exports. See spec §14 Phase 3.

---

## For AI agents: start here

1. Read **[docs/VIDEO_DASHBOARD_SPEC.md](docs/VIDEO_DASHBOARD_SPEC.md)** (especially §0 workflow, §6 agent API, §10 security, §14 phases).
2. Read **[PHASE1_CHECKLIST.md](PHASE1_CHECKLIST.md)** for what is done vs partial.
3. Read **[DEVIATIONS.md](DEVIATIONS.md)** before assuming spec defaults (storage, GitHub, cron, etc.).

**Rules not to break:**

- Do not weaken **approval / publish / mark-posted** gates or SHA-256 binding.
- Do not allow **agent keys** to approve, publish-confirm, or mark posted.
- Do not enable **`ALLOW_DEV_CREDENTIALS`** on hosted production.
- Do not edit **`cursor/identity.ts`** (regenerate via `add-app-identity` if needed).
- Do not commit **secrets** or real `DATABASE_URL` values.
- Record intentional spec differences in **DEVIATIONS.md**; update **PHASE1_CHECKLIST.md** when closing acceptance items.
- Run **`npm test`** (and e2e when touching flows) before proposing merges.

---

## Troubleshooting

| Symptom | Likely cause | What to do |
| --- | --- | --- |
| Login loop on **hosted** URL | Old Edge middleware vs Node identity mismatch (fixed in `cdc3063+`) | Hard refresh; ensure latest deploy; use Grok Bot signed-in open |
| **`/access-required?reason=...`** | Hosted gate denied | `missing_header` → open from Grok Build signed in; `preview_not_allowed` → use production URL not preview; `bootstrap_owner_email_not_set` → set `BOOTSTRAP_OWNER_EMAIL` secret; `user_provision_failed` / DB reasons → check Postgres |
| **Application error** (digest) on hosted | DB schema not ready or uncaught Prisma error | Fixed in `fcd9f81+` (bootstrap + safe gate); verify `DATABASE_URL` on app |
| **Empty overview** after login | Fresh database | Expected—seed demo data locally; hosted starts empty until you create content |
| **`P1001` / connection errors** | Postgres down or wrong `DATABASE_URL` | Start Docker Postgres; test URL with `psql` or GUI; match `DIRECT_URL` |
| Local login fails | Dev creds off or wrong seed email | `ALLOW_DEV_CREDENTIALS=true`, re-run `npm run db:seed`, use `owner@example.test` / `password123` |
| Agent 403 on approve | By design | Use human session for approval actions |

---

## License / content

Seed assets and licenses are marked **SEED — not for production**. Replace with real licensed media before public distribution.