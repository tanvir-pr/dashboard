# Phase 1 acceptance checklist (section 14)

| Criterion | Status | Notes |
|---|---|---|
| Owner sign-in; uninvited blocked | Pass | Invite-only signIn callback; dev credentials for seed owner |
| Pages + cadence slot generation | Pass | Pages list, `POST /api/pages/[id]/generate-slots`, UI on Pages |
| Calendars drag-reschedule | Pass | Global + per-page `CalendarBoard` (dnd-kit), `PATCH /api/calendar/items/[id]/move` |
| Ideas board + duplicate warning | Pass | Kanban columns; `POST /api/ideas` returns `duplicateWarning` |
| Beat sheets versioned | Pass | `BeatSheetEditor` + `POST /api/videos/[code]/beat-sheets` |
| Spec editor + validation | Pass | CodeMirror `SpecEditor`, Ajv validate/save, storyboard preview |
| Render lifecycle queue→hash→review | Pass | Queue/retry/cancel APIs, production UI, node claim/complete |
| Heartbeat + fallback | Partial | Heartbeat + laptop render pipeline in `render/`; `backup-render.yml` + `actions-result` webhook; cron dispatch still operator-wired |
| Review player + SHA-256 + comments | Pass | Review player, hash display, `ReviewComments` with timecode |
| Approval hash + invalidation | Pass | Server services + Vitest tests 1–8, 12 |
| Packaging limits | Pass | `packaging-limits.ts` + per-platform `PackagingEditor` on review |
| Manual kit + mark posted gating | Pass | `ManualKit`, `MarkPostedForm`, publish-service + tests |
| Sound license required | Pass | Schema validation; assets/sounds list UI; agent POST requires `licenseId` |
| Agent API + 403 on approve/publish | Pass | §6.3 table implemented in `agent-router` + denylist |
| Audit log | Pass | `writeAudit` + Owner/Admin audit table UI |
| EN/BN + dark theme | Pass | next-intl + dark layout |
| Security tests 1–8,10–12,14,15 | Pass | Vitest `approval-gating` + `api-auth` (13 webhook, 15 session mock) |
| GitHub sync §9 | Partial | Inbound sync + webhook + Connections UI; **no write-back** to repo without Phase 2 |
| Playwright e2e core flows | Pass | `tests/e2e/core-flows.spec.ts` (`npm run test:e2e`) |

**Still Phase 2 / deploy wiring (not blocking Phase 1 MVP):**

- Security test **9** (scheduled native publish when approval invalidated) — no native platform APIs in Phase 1.
- Node **signed PUT** to R2/Supabase (Phase 1 uses `POST /api/nodes/v1/jobs/{id}/upload` multipart to dashboard storage).
- Team invite/create UI (read-only team list in Phase 1).
- Manual metrics entry UI (API-only).
- Review checklist JSON editor (model exists; UI not built).