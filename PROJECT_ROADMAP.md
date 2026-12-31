# Personal OS — Project Roadmap & Mind Map

> Single source of truth for project direction. Verify GitHub/Supabase/CI before making claims.
> Last reconciled: 2026-12-31.

## Current position

**Completed:** Core productivity, Recurring Tasks V1, Reminders V1, and Progress & Streaks V1.

**Completed:** Organization V1 — projects, subtasks, checklists, notes, and tags.

**Completed:** Analytics V1 — task stats, time tracking, project breakdown, activity summary (`/dashboard/analytics`).

**Completed:** AI Assistant V1 — brain dump → tasks, task breakdown, checklist creation, reminders (`/dashboard/ai`).

**Completed:** Research Agent V1 — web research, source extraction, source-backed answers (`/dashboard/research`).

**Completed:** Adaptive Scheduling — workload prediction, overload risk detection, productivity patterns, adaptive suggestions (`/dashboard/adaptive`).

**In progress:** Production hardening. Repository code fixes, local verification, and Supabase/Vercel deployment automation are in place; live Supabase authentication and hosted deployment sign-off remain outstanding because no provider logins are present.

## Mind map

```text
PERSONAL OS
│
├── CORE PRODUCTIVITY [DONE]
│   ├── Authentication / Dashboard / Tasks
│   ├── Status / Priority / Duration
│   ├── Activity events
│   └── Day / Week / Month calendar
│
├── TIME & SCHEDULING [PARTIAL]
│   ├── Due date/time [DONE]
│   ├── Scheduled start/end [DONE]
│   ├── Recurring tasks [DONE — PR #5]
│   ├── Reminders [DONE — PR #7]
│   └── Conflict-aware scheduling [LATER]
│
├── GOALS & PROGRESS [DONE — PR #8]
│   ├── Generic measurable goals
│   ├── Custom units
│   ├── Progress history
│   ├── Current + longest streaks
│   └── Batched dashboard loading
│
├── ORGANIZATION [DONE]
│   ├── Projects
│   ├── Subtasks
│   ├── Checklists
│   ├── Notes
│   └── Tags
│
├── ANALYTICS [DONE]
│   ├── Task and completion stats
│   ├── Planned vs actual time
│   ├── Project breakdown
│   └── Activity summary
│
├── AI ASSISTANT [DONE]
│   ├── Brain dump → tasks
│   ├── Task breakdown
│   ├── Checklist creation
│   └── Validated tool-based actions
│
├── RESEARCH AGENT [DONE]
│   ├── Web search
│   ├── Source extraction
│   └── Source-backed citations
│
├── ADAPTIVE PERSONAL OS [DONE]
│   ├── Learn actual duration
│   ├── Detect overload/procrastination
│   ├── Predict workload
│   └── Adapt schedules from behavior
│
└── PRODUCTION HARDENING [IN PROGRESS]
    ├── Live Supabase migration verification
    ├── Foreign-key indexes and performance
    ├── Timezone/DST completion
    ├── Expanded tests and CI
    ├── Observability
    └── Backups and recovery
```

## Execution order

1. Recurring Tasks V1 — DONE
2. Reminders V1 — DONE
3. Progress & Streaks V1 — DONE
4. Organization V1 — DONE
5. Analytics V1 — DONE
6. AI Assistant V1 — DONE
7. Research Agent V1 — DONE
8. Adaptive Scheduling — DONE
9. **Production hardening — IN PROGRESS**

## Definition of done — every feature

1. Data model/schema
2. Authorization/RLS
3. Backend/application logic
4. Edge cases/failure states
5. Unit/integration/regression tests
6. UI/UX
7. CI/build
8. Migration/recovery implications
9. Documentation + `PROJECT_STATE.md`

## Quality rules

- PostgreSQL/Supabase is the source of truth for persisted data.
- Never invent schema or authorization behavior.
- Preserve activity history for future analytics/adaptive scheduling.
- AI uses validated application tools rather than direct database writes.
- Merge only after CI is green.
- Security/performance findings are fixed or explicitly tracked.
- Project state must be reconciled after each milestone.

## Current engineering priorities

### P0 — Product correctness
- Keep `main` green.
- Verify authentication and owner isolation.
- Maintain regression coverage for task, recurrence, reminder and progress flows.

### P1 — Production hardening
- [ ] Verify all migrations against the live Supabase project and capture exact remote history; the local hardening migration is not applied.
- [x] Review visible foreign-key indexes and add the missing checklist owner/filter index; live query-plan review remains pending.
- [x] Add user-local timezone/DST semantics: new recurrence rules store an IANA timezone and preserve wall-clock time across DST; reminders convert local input in the selected timezone. Legacy recurrence rules without timezone metadata remain UTC-based.
- [~] Add regression coverage: SSRF/address filtering, bounded request bodies and shape validation, reminder timezone validation, recurrence/reminder DST conversion, AI command parsing, and task input normalization are covered; broader product-flow/browser integration coverage against a live Supabase instance remains.
- [x] Close remaining local API/service gaps: validate AI chat/tool/research JSON routes with bounded bodies, load AI task context server-side, parse AI reminder times in the user's timezone, allowlist task update fields, and verify project/task-child/research ownership in the service layer.
- [x] Verify GitHub Actions on hardening commits `21e02c8`, `bdd2e00`, and `4914427`; runs `52803990737`, `52983457583`, and `52986520017` succeeded.
- [x] Add common browser security headers and document the deployed-origin verification; CSP/HSTS are intentionally deferred pending domain review.
- [x] Add turnkey Supabase/Vercel deployment setup (`c4522ed`): `supabase/config.jsonc`, `.env.example`, `/api/health`, `scripts/deploy.ps1`, `scripts/setup-vercel-env.ps1`, npm shortcuts, and `docs/deployment.md`. `vercel` 69.12.0 and `supabase` 3.8.0 are installed globally; GitHub Actions run `52995552964` succeeded. Live project link/migration/deploy still requires `supabase login` and `vercel login`.

### P2 — Operations and recovery
- [ ] Configure production error monitoring and structured operational alerts.
- [~] Document backup/recovery expectations in `docs/production-hardening.md`; provider backup/PITR configuration and a restore drill remain to be verified.
- [~] Review auth, RLS, external requests, and service-role usage locally; remote Supabase advisor and deployed-environment review remain pending.

## Branch map

- `main` — stable integrated product.
- Historical feature branches remain for traceability; do not treat them as current work unless GitHub confirms an active PR.

## Decision log

- 2026-08-30: Established persistent project-state hierarchy and mind tree.
- 2026-08-30: Scheduler/calendar integrated.
- 2026-08-30: Progress/streaks designed as a generic system rather than book-specific logic.
- 2026-09-05: Recurring Tasks V1, Reminders V1 and Progress & Streaks V1 verified as merged.
- 2026-09-05: Security issue #6 remediated and closed; security verification reported 0 lints.
- 2026-09-05: Organization V1 promoted to the next roadmap milestone.
- 2026-12-30: Organization V1, Analytics V1, AI Assistant V1, Research Agent V1, and Adaptive Scheduling reconciled as complete at commit `a15a7fa`; Production hardening started with repository hardening changes. Live database and deployment verification remain pending.
- 2026-12-31: Recurrence rules created in the dashboard now store the browser IANA timezone and preserve local wall-clock time across DST; legacy rules without timezone metadata remain UTC-based. Reminder wall-clock input and display now use the selected timezone. Live Supabase and deployment checks remain pending.
- 2026-12-31: Full QA pass fixed remaining API input/service gaps and added regression tests (47 tests passing locally) in commit `4914427`; GitHub Actions run `52986520017` succeeded. Hosting could not be performed because no Vercel/Supabase credentials or production environment configuration are present in the workspace; the deployment remains an operator step.
- 2026-12-31: Added turnkey Supabase/Vercel deployment automation in commit `c4522ed`; GitHub Actions run `52995552964` succeeded. The workstation now has `vercel` 69.12.0 and `supabase` 3.8.0 installed, but neither CLI is authenticated, so no Supabase project was created/linked and no deployment was made. `docs/deployment.md` documents the one-command flow; live verification still requires provider logins and a database backup before applying migrations.
