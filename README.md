# Personal OS

A personal productivity web app designed to become a user's **personal operating system**.

Instead of being only a todo list, Personal OS is planned to combine planning, scheduling, notes, goals, reminders, behavioral analytics, and AI assistance in one system.

## Vision

**Plan → Execute → Track → Analyze → Adapt**

The long-term goal is for the system to learn from real usage patterns and help users build more realistic schedules, identify recurring problems, and make better decisions about their time.

## Planned Features

- Tasks, subtasks, and checklists
- Goals and projects
- Day, week, and month planning
- Calendar and reminders
- Notes and tags
- Recurring tasks
- Activity/event tracking
- Daily, weekly, and monthly analytics
- AI daily briefings and reviews
- AI-assisted planning and task breakdown
- Web research agent for finding useful resources
- Adaptive scheduling based on historical behavior

## Development Roadmap

### V1 — Core Productivity
Authentication, dashboard, tasks, goals, projects, notes, calendar foundations, and activity tracking.

### V2 — Scheduling & Analytics
Recurring tasks, reminders, scheduling logic, productivity statistics, planning accuracy, and behavioral insights.

### V3 — AI Assistant
Brain-dump-to-tasks, daily planning, daily reviews, and AI-generated briefings.

### V4 — Research Agent
Web research, source extraction, ranking, summarization, and optional task/resource generation.

### V5 — Adaptive Personal OS
Behavior modeling, workload prediction, intelligent scheduling, and continuous improvement from user activity.

## Architecture Principles

- PostgreSQL as the source of truth
- Activity events preserved for historical analysis
- Deterministic business logic for scheduling and constraints
- AI operates through validated tools rather than direct database access
- User approval for consequential external or bulk actions
- Privacy and data isolation designed from the beginning

## Verified status

The current verified baseline on `main` includes the core productivity foundation plus **Recurring Tasks V1**, **Reminders V1**, **Progress & Streaks V1**, **Organization V1**, **Analytics V1**, **AI Assistant V1**, **Research Agent V1**, **Adaptive Scheduling**, and repository-side **Production hardening**. `PROJECT_STATE.md` is the canonical checkpoint for verified work, CI results, ownership boundaries, and remaining external checks.

The recurrence implementation includes daily, weekly, and monthly rules, next-occurrence generation, validation, activity events, idempotency protection, and IANA-timezone-aware local wall-clock handling across DST (legacy rules without timezone metadata stay UTC-based). Reminders include owner-scoped data access, upcoming-reminder queries, an in-app channel contract, authenticated delivery, durable notifications, timezone-converted scheduling, and dashboard UI.

Remaining production sign-off requires an operator with external access: applying/verifying the Supabase hardening migration, confirming backup/PITR and restore drills, checking deployed security headers, and configuring production monitoring. See `docs/production-hardening.md`.

## Deployment (Supabase + Vercel)

The repository includes `supabase/config.jsonc`, `.env.example`, `scripts/deploy.ps1`, `scripts/setup-vercel-env.ps1`, a `/api/health` configuration check, and npm shortcuts. After installing/logging in to the CLIs (`npm install -g supabase@latest vercel@latest`, `supabase login`, `vercel login`), the full hosted setup is:

```powershell
npm run deploy:setup -- -ProjectRef <supabase-ref> -DbPassword <database-password> -ApplyMigrations -Prod
```

Run once without `-ApplyMigrations -Prod` for a dry-run and preview deployment. Existing `.env.local` values are reused; missing Supabase keys are read through the CLI and `CRON_SECRET` is generated automatically. See `docs/deployment.md` for the complete runbook, auth URL setup, cron-plan notes, and verification steps.

## Local development

The repository uses Next.js and includes scripts for development, production builds, and unit/regression tests for recurrence, reminders, progress, timezone/DST conversion, request validation, SSRF protection, AI command parsing, and task input normalization:

```bash
npm install
npm run dev
npm run test
npm run build
npm run check
```

Copy `.env.example` to `.env.local` and fill in the Supabase values before exercising authenticated flows locally. Docker is required for the local Supabase stack (`npm run supabase:start`); hosted Supabase is the supported path when Docker is unavailable.

## Project-state references

- `PROJECT_STATE.md` is the canonical verified checkpoint for current implementation status.
- `PROJECT_ROADMAP.md` describes longer-term direction and may lag behind merged work; verify it against the actual repository and CI before making claims.
- `docs/deployment.md` covers Supabase + Vercel setup and verification.
- `docs/production-hardening.md` covers security hardening and live operator checks.

## License

To be decided.
