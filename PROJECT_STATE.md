# Personal-OS — Persistent Project State

> Canonical recovery checkpoint. Read this before making project claims or changes.
> Last reconciled: 2026-12-31.

## Current verified state

- Stable integration branch: `main`
- Latest pushed QA commit: `4914427` (`fix: validate remaining API inputs and harden task and research writes`); GitHub Actions run `52986520017` succeeded. Documentation-only reconciliation follows it.
- Recurring Tasks V1 — implemented and pushed.
- Reminders V1 — implemented and pushed.
- Progress & Streaks V1 — implemented and pushed.
- Organization V1 — implemented and pushed.
- Analytics V1 — implemented and pushed.
- AI Assistant V1 — implemented and pushed.
- Research Agent V1 — implemented and pushed.
- Adaptive Scheduling — implemented and pushed.
- Security issue #6 — remediated in migration `20260905163000_restrict_rls_auto_enable_execute.sql`; live Supabase verification must be re-run.
- Open GitHub issue backlog — not re-verified in this checkpoint.
- Production-hardening implementation commits: `21e02c8` (security/DB/CI hardening), `bdd2e00` (timezone/DST recurrence and reminders), and `4914427` (final API/service QA hardening). GitHub Actions succeeded for all three (`52803990737`, `52983457583`, `52986520017`). Local checks on `4914427` pass: 47 tests, `npx tsc --noEmit`, `npm run build`, and `npm audit --omit=dev --audit-level=high` (0 vulnerabilities). Earlier hardening commit `21e02c8` also passed `npm ci --dry-run --ignore-scripts`.
- Hardening work now includes SSRF-safe bounded research fetching, bounded request bodies with shape validation across all API routes, owner-consistency database guards, organization migration repairs, browser security headers, pinned dependencies, timezone/DST-aware recurrence and reminder scheduling, task-update field allowlisting, ownership checks in project/task-child/research services, AI reminder time parsing, and additional regression tests.
- Deployment setup commit `c4522ed` (`chore: add turnkey Supabase and Vercel deployment setup`) adds `supabase/config.jsonc`, `.env.example`, `/api/health`, `scripts/deploy.ps1`, `scripts/setup-vercel-env.ps1`, npm Supabase/Vercel shortcuts, and `docs/deployment.md`. `vercel` 69.12.0 and `supabase` 3.8.0 are installed globally on this workstation. Local checks pass: 47 tests, `npx tsc --noEmit`, `npm run build`, `npm audit --omit=dev --audit-level=high` (0 vulnerabilities), PowerShell syntax checks, and logged-out preflight error paths. GitHub Actions run `52995552964` succeeded.
- The hardening migration has not been applied. No linked Supabase project/configuration was available in this workspace, so live schema, backup/PITR, restore, and deployed-header checks remain unverified.
- New recurrence rules store an IANA timezone and preserve local wall-clock time across DST; legacy rules without timezone metadata continue in UTC. Reminder local input is converted in the selected timezone and lists display in that timezone. AI reminder phrases are converted in the browser timezone.
- Hosting has not been performed: no Vercel/Supabase logins, tokens, linked project configuration, or required production environment variables exist in this workspace. Docker is unavailable, so the local Supabase stack cannot run here. The deployment helper is ready: once `supabase login` and `vercel login` (or `SUPABASE_ACCESS_TOKEN`/`VERCEL_TOKEN`) are available, `npm run deploy:setup -- -ProjectRef <ref> -DbPassword <password> -ApplyMigrations -Prod` links Supabase, dry-runs/applies migrations, writes `.env.local`, pushes Vercel env vars, deploys, and checks `/api/health`. `docs/deployment.md` covers the runbook, Supabase Auth URL configuration, Vercel Hobby cron limitation (5-minute cron needs Pro or an external scheduler), and manual fallback; `docs/production-hardening.md` covers remaining live operator checks.

## Source-of-truth hierarchy

1. Actual GitHub repository and branch contents
2. Actual Supabase schema/data contract
3. CI/test results
4. `PROJECT_STATE.md`
5. `PROJECT_ROADMAP.md`
6. Chat history/memory

If sources disagree, verify the higher-priority source. Never guess.

## Anti-confusion protocol

Before every substantial change:
1. Read roadmap and project state.
2. Verify active branch and PR state.
3. Inspect relevant code.
4. Verify live Supabase schema for DB changes.
5. Make the smallest safe change.
6. Run CI/tests/build where applicable.
7. Re-read changed files and verify the result.
8. Update this checkpoint after milestones.
9. Never report a change as verified until the authoritative system confirms it.

Branches are not PRs. A Compare & pull request button only means a branch has changes relative to its base.

## Completed milestones

### Recurring Tasks V1 — COMPLETE
- Daily, weekly and monthly recurrence rules.
- Weekly cycle anchoring.
- Monthly day 29–31 clamping with preserved anchor day.
- Recurrence validation and creation UI.
- Next-occurrence generation after completion.
- Activity events and guarded completion updates.
- Shared recurrence types and regression tests.
- Supabase partial unique index for recurring occurrence idempotency.
- PostgreSQL `23505` handling.
- Reproducible migration.
- V1 occurrence-only editing semantics.
- Production hardening added IANA timezone metadata to newly created dashboard rules and local wall-clock/DST preservation; legacy rules without timezone metadata remain UTC-based.

### Reminders V1 — COMPLETE
- Owner-scoped reminders and notifications with RLS.
- Task ownership validation.
- Scheduled timestamp + timezone field.
- `IN_APP` channel.
- Upcoming-reminder query and server action boundary.
- Authenticated cron delivery endpoint.
- Durable notification records and delivery idempotency.
- Activity events, dashboard scheduling/upcoming UI.
- Validation tests, cron configuration and CI verification.
- Production hardening converts reminder wall-clock input in the selected IANA timezone, validates timezone names, and displays reminder times in the stored timezone; DST ambiguity uses the earlier instant and spring-forward gaps use compatible disambiguation.

### Progress & Streaks V1 — COMPLETE
- Generic measurable goals with positive targets.
- Positive progress entries with date validation.
- Current and longest streak calculations; duplicate entries on one day count once.
- Dashboard goal cards, progress logging, percentage and streak display.
- Goals/progress migration with owner-scoped RLS and positive-value constraints.
- Batched dashboard loading to avoid N+1 progress queries.
- Authenticated `user_id` enforced at the service boundary.
- Progress unit tests included in the repository test command.
- PR #8 merged to `main`.

### Organization V1 — COMPLETE (data + service + core UI)
- **Projects** — COMPLETE
  - `projects` table with owner-scoped RLS, title/color, indexes.
  - `tasks.project_id` association in create/update service logic.
  - Project service layer (`src/lib/project-service.ts`).
  - Projects management page (`/dashboard/projects`).
  - Task editor project selector UI.
- **Subtasks** — COMPLETE
  - `subtasks` table with owner-scoped RLS.
  - Subtask service layer (`src/lib/subtask-service.ts`).
  - Subtask server actions (`src/app/dashboard/actions-subtasks.ts`).
  - Subtask UI integrated into task editor (`edit-task.tsx`).
- **Checklists** — COMPLETE
  - `checklists` table with owner-scoped RLS.
  - Checklist service layer (`src/lib/checklist-service.ts`).
  - Checklist server actions (`src/app/dashboard/actions-checklists.ts`).
  - Checklist UI integrated into task editor (`edit-task.tsx`).
- **Notes** — COMPLETE
  - `notes` table with owner-scoped RLS, tags array.
  - Note service layer (`src/lib/note-service.ts`).
  - Notes management page (`/dashboard/notes`).
- **Tags** — COMPLETE
  - `tags` table with owner-scoped RLS and per-user unique names.
  - `task_tags` junction table with RLS via task ownership.
  - Tag service layer (`src/lib/tag-service.ts`).
  - Tags management page (`/dashboard/tags`).

## Security / hardening status

- `public.rls_auto_enable()` client execution restricted; security issue #6 closed.
- Security verification reported 0 advisor lints after remediation.
- Foreign-key indexing/performance findings should still be reviewed during production hardening.
- CI/build must remain a merge gate for future work.

## Roadmap

1. Recurring Tasks V1 — DONE
2. Reminders V1 — DONE
3. Progress & Streaks V1 — DONE
4. Organization V1 — DONE
   - Projects — database schema + RLS + service layer + UI page (`/dashboard/projects`) + task editor selector
   - Subtasks — database schema + RLS + service layer + UI integrated into task editor (`edit-task.tsx`)
   - Checklists — database schema + RLS + service layer + UI integrated into task editor (`edit-task.tsx`)
   - Notes — database schema + RLS + service layer + UI page (`/dashboard/notes`)
   - Tags — database schema + RLS + service layer + UI page (`/dashboard/tags`)
5. Analytics V1 — DONE
   - Analytics service layer (`src/lib/analytics-service.ts`)
   - Analytics page (`/dashboard/analytics`) with task stats, time tracking, project breakdown, activity summary
6. AI Assistant V1 — DONE
   - AI service layer with tool definitions (`src/lib/ai-service.ts`)
   - AI chat page (`/dashboard/ai`) with brain dump, task creation, subtask breakdown, checklist creation, reminders
   - API routes: `/api/ai/chat`, `/api/ai/context`, `/api/ai/execute`
   - Rule-based parser (works without external API key; upgradeable to LLM)
7. Research Agent V1 — DONE
   - Research service layer (`src/lib/research-service.ts`)
   - Database: research_sessions, research_sources, research_results with owner-scoped RLS
   - Web search via DuckDuckGo HTML (`/api/research/search`)
   - Content extraction from URLs (`/api/research/extract`)
   - Save research answers with citations (`/api/research/result`)
   - Research management page (`/dashboard/research`)
8. Adaptive Scheduling — DONE
   - Adaptive service layer (`src/lib/adaptive-service.ts`)
   - Task history analysis: actual vs estimated duration, accuracy tracking
   - Workload prediction for next 7 days (`/api/adaptive/insights`)
   - Overload risk detection with capacity-based thresholds
   - Productivity pattern analysis (best hours/days)
   - Adaptive suggestions: reschedule overloaded tasks, break down stale tasks
   - Adaptive scheduling page (`/dashboard/adaptive`) with accept-reschedule action
   - API routes: `/api/adaptive/insights`, `/api/adaptive/suggestions`
9. Production hardening — IN PROGRESS (repository-side QA and deployment automation complete; live Supabase/deployment/operator checks pending)

## Mind tree

```mermaid
mindmap
  root((PERSONAL-OS))
    Core Productivity [DONE]
      Authentication
      Dashboard
      Tasks
      Scheduler
      Calendar
      CI
    Recurring Tasks V1 [DONE]
      Daily
      Weekly anchored
      Monthly anchored
      Occurrence generation
      DB idempotency
      Tests
    Reminders V1 [DONE]
      Reminder model
      Owner RLS
      Cron delivery
      Notifications
      Idempotency
      Timezone/DST [DONE]
    Progress & Streaks V1 [DONE]
      Goals
      Progress logs
      Current + longest streaks
      Dashboard
      Batched loading
      Tests + RLS
    Organization V1 [DONE]
      Projects
      Subtasks
      Checklists
      Notes
      Tags
    Analytics V1 [DONE]
      Task stats
      Time tracking
      Project breakdown
      Activity summary
    AI Assistant V1 [DONE]
      Brain dump to tasks
      Task breakdown
      Checklist creation
      Validated tool actions
    Research Agent V1 [DONE]
      Web search
      Source extraction
      Citations
      Research sessions
    Adaptive Scheduling [DONE]
      Duration learning
      Workload prediction
      Overload detection
      Productivity patterns
      Reschedule suggestions
    Production Hardening [IN PROGRESS]
      Live migration verification
      Foreign-key index review
      Timezone/DST completion [DONE]
      Expanded tests [DONE in repo]
      API input validation [DONE]
      Deployment automation [DONE]
      Observability
      Backups/recovery
      Hosted deployment
```

## Definition of done — every feature

A feature is not complete merely because the UI works. Where applicable, verify:
1. Data model/schema
2. Authorization/RLS
3. Backend/application logic
4. Edge cases and failure states
5. Unit/integration/regression tests
6. UI/UX
7. CI/build
8. Migration/recovery implications
9. Documentation + `PROJECT_STATE.md`

## Future-session rule

Never infer progress from chat wording. Verify GitHub branch/PR state, inspect relevant files, verify Supabase for data changes, verify CI, and update this checkpoint. If uncertain, mark it uncertain and continue verification rather than guessing.
