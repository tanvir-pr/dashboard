# Phase 1 acceptance checklist (section 14)

| Criterion | Status | Notes |
|---|---|---|
| Owner sign-in; uninvited blocked | Pass | Invite-only signIn callback; dev credentials for seed owner |
| Pages + cadence slot generation | Partial | Pages + `generateCadenceSlots` lib; UI create/generate API stubbed — list view works |
| Calendars drag-reschedule | Deferred | Route shell; dnd-kit not wired yet |
| Ideas board + duplicate warning | Partial | Ideas list; duplicate check API not full |
| Beat sheets versioned | Deferred | Schema + UI tab shell |
| Spec editor + validation | Partial | Ajv + semantic rules lib; editor UI not full |
| Render lifecycle queue→hash→review | Partial | Models + node heartbeat API; full queue UI/upload paths minimal |
| Heartbeat + fallback | Partial | Heartbeat API; fallback cron stubbed |
| Review player + SHA-256 + comments | Partial | Review page with player + approve; timestamped comments API partial |
| Approval hash + invalidation | Pass | Server services + tests |
| Packaging limits | Partial | `packaging-limits.ts`; full per-platform editor UI shell |
| Manual kit + mark posted gating | Pass | `publish-service` + tests |
| Sound license required | Partial | Schema + spec validation; CRUD UI shell |
| Agent API + 403 on approve/publish | Pass | Agent routes + tests |
| Audit log | Partial | `writeAudit` on key actions; UI shell |
| EN/BN + dark theme | Pass | next-intl + dark layout |
| Security tests 1–8,10–12,14,15 | Partial | 1–12,14 in Vitest; **15** (unauthenticated API) manual via `/api/me` |