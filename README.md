# Video Operations Dashboard (Phase 1 MVP)

Voiceless short-video operations dashboard for multi-page publishing (YouTube Shorts, Facebook/Instagram Reels, TikTok). **Phase 1** is manual posting only: download, copy caption, mark as posted — no platform APIs yet.

Full requirements: [docs/VIDEO_DASHBOARD_SPEC.md](docs/VIDEO_DASHBOARD_SPEC.md)

## Stack

- Next.js 15 (App Router), TypeScript, Tailwind, next-intl (`en` / `bn`)
- PostgreSQL + Prisma 6
- Auth.js (NextAuth): invite-only email/Google; dev credentials when enabled
- Local file storage (Phase 1) with signed media URLs

## Local setup

1. PostgreSQL database and `DATABASE_URL` in `.env` (see `.env.example`).
2. `npm install`
3. `npm run db:push`
4. `npm run db:seed`
5. `npm run dev` → http://localhost:3000/en/overview

### Owner login (development)

After seed, with `ALLOW_DEV_CREDENTIALS=true`:

- Email: value of `OWNER_EMAIL` (default `owner@example.test`)
- Password: `password123`

**Production:** set `OWNER_EMAIL` to the real owner address, disable `ALLOW_DEV_CREDENTIALS`, configure `EMAIL_SERVER` / Google OAuth.

## Tests

```bash
npm test
```

Runs Prisma seed plus Vitest security tests (spec §10.6, Phase 1 subset).

## Deviations

See [DEVIATIONS.md](DEVIATIONS.md).