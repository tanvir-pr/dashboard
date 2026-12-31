# Video Operations Dashboard (Phase 1 MVP)

Voiceless short-video operations dashboard for multi-page publishing (YouTube Shorts, Facebook/Instagram Reels, TikTok). **Phase 1** is manual posting only: download, copy caption, mark as posted — no platform APIs yet.

Full requirements: [docs/VIDEO_DASHBOARD_SPEC.md](docs/VIDEO_DASHBOARD_SPEC.md)

## Stack

- Next.js 15 (App Router), TypeScript, Tailwind, next-intl (`en` / `bn`)
- PostgreSQL + Prisma 6
- Auth.js (NextAuth): invite-only email/Google; dev credentials when enabled locally
- Local file storage (Phase 1) with signed media URLs

Local development uses **NextAuth only** (email magic link, Google if configured, or dev email+password). **Grok Bot / Cursor identity is not used** on `localhost`.

## Run locally on Windows

### Prerequisites

- **Node.js 20 LTS** (or 22 LTS): [https://nodejs.org](https://nodejs.org). Check with `node -v`.
- **PostgreSQL** — pick one:
  - **Docker Desktop** (recommended): run Postgres in a container (see below).
  - **Local install**: PostgreSQL 16+ from [https://www.postgresql.org/download/windows/](https://www.postgresql.org/download/windows/).
  - **Neon** (free cloud): create a database at [https://neon.tech](https://neon.tech) and use the connection string as `DATABASE_URL`.
- **Git** and this repo cloned from `main` on GitHub.

### 1. Postgres with Docker (optional)

In PowerShell, with Docker Desktop running:

```powershell
docker run -d --name vd-postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=vdashboard -p 5432:5432 postgres:16
```

Connection string:

```text
postgresql://postgres:postgres@localhost:5432/vdashboard?schema=public
```

### 2. Environment

From the repo root:

```powershell
copy .env.example .env
```

Edit `.env` and set at minimum:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Your Postgres URL (Docker, local, or Neon) |
| `DIRECT_URL` | Same as `DATABASE_URL` for local dev |
| `AUTH_SECRET` | Random secret — e.g. `openssl rand -base64 32` in Git Bash, or any long random string |
| `NEXTAUTH_URL` | `http://localhost:3000` |
| `ALLOW_DEV_CREDENTIALS` | `true` for local owner login |
| `OWNER_EMAIL` | Email for the seeded owner (default in seed matches `owner@example.test` if you keep the example) |

Leave **`CURSOR_APP_ID`** and **`BOOTSTRAP_OWNER_EMAIL` unset** locally.

### 3. Install, database, run

```powershell
npm install
npm run db:push
npm run db:seed
npm run dev
```

Open **http://localhost:3000/en/login** (or you will be redirected there from protected routes).

### 4. Local owner login

After seed, with `ALLOW_DEV_CREDENTIALS=true`:

- **Email:** `owner@example.test` (or the address you set in `OWNER_EMAIL` before seeding)
- **Password:** `password123`

Then use **http://localhost:3000/en/overview**.

To re-seed after changing `OWNER_EMAIL`, run `npm run db:seed` again.

**Hosted (Grok Build) production:** use Grok Bot sign-in only; do not enable `ALLOW_DEV_CREDENTIALS`.

## Tests

```bash
npm test
```

Runs Prisma seed plus Vitest security tests (spec §10.6, Phase 1 subset).

## Deviations

See [DEVIATIONS.md](DEVIATIONS.md).