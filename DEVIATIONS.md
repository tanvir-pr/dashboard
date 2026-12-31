# Deviations from VIDEO_DASHBOARD_SPEC.md

Documented per section 0 instructions.

| Area | Spec | This build (Phase 1) | Reason |
|---|---|---|---|
| Storage | Supabase or R2 | Local filesystem (`STORAGE_PROVIDER=local`) with HMAC-signed URLs | Works on Grok Build without external secrets; Phase 2 can swap adapter |
| Auth | Email magic link + Google | Same providers when configured; **dev credentials** when `ALLOW_DEV_CREDENTIALS=true` | Enables seeded login and CI without SMTP/OAuth |
| Prisma | Unspecified version | Prisma **6.19** (`db push` + seed) | Prisma 8 CLI flow not used in this environment |
| Background jobs | Inngest / Vercel Cron | Protected `POST /api/cron/render-fallback` route; operator must schedule cron in deployment | No Inngest keys in Phase 1 |
| GitHub sync | Full bidirectional sync | **Inbound** spec import + webhook dedupe + manual sync; skips commits authored by dashboard; **no push/write-back** | Write-back needs conflict rules and CI; deferred to Phase 2 |
| Node upload | Signed PUT URLs to object storage | `upload-url` returns keys; **multipart `POST …/upload`** writes bytes server-side (local disk in Phase 1) | R2/Supabase presign in Phase 2 |
| Security test 9 | Scheduled post fails when approval invalidated | Not automated | No native scheduling/publish workers in Phase 1 (manual posting only) |
| Team / settings UI | Full CRUD | Read-only lists for users, keys, settings | Invite/key rotation UI deferred; APIs partially present |
| Review checklist | Interactive checklist on review | Model in schema; no dedicated UI | Comments + approve flow cover Phase 1 review |
| Analytics | Weekly reports | Empty state + agent `analytics/weekly` stub | No synced platform metrics in Phase 1 |