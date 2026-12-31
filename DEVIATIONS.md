# Deviations from VIDEO_DASHBOARD_SPEC.md

Documented per section 0 instructions.

| Area | Spec | This build (Phase 1) | Reason |
|---|---|---|---|
| Storage | Supabase or R2 | Local filesystem (`STORAGE_PROVIDER=local`) with HMAC-signed URLs | Works on Grok Build without external secrets; Phase 2 can swap adapter |
| Auth | Email magic link + Google | Same providers when configured; **dev credentials** when `ALLOW_DEV_CREDENTIALS=true` | Enables seeded login and CI without SMTP/OAuth |
| Prisma | Unspecified version | Prisma **6.19** (`db push` + seed) | Prisma 8 CLI flow not used in this environment |
| Background jobs | Inngest / Vercel Cron | Protected cron routes stubbed; fallback check simplified | No Inngest keys in Phase 1 |
| GitHub sync | Full bidirectional sync | Read/sync **stub** + Connections UI placeholder unless `GITHUB_TOKEN` set | Credentials not required for MVP demo |
| UI completeness | Every screen fully featured | All routes exist; some advanced widgets simplified (charts empty until data) | Phase 1 scope prioritizes workflow + security |
| Agent API | Full endpoint set | Core read/write + hard denylist; not every agent route from §6.3 | Extensible for Phase 2 |