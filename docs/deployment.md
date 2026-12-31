# Deployment runbook (Supabase + Vercel)

This repository is pre-wired for a hosted Supabase project and a Vercel deployment. The helper scripts automate linking, migration checks, local env generation, Vercel environment variables, and deployment. Live steps still require your Supabase and Vercel logins and a database backup before applying migrations.

## What is already configured

| Item | Location | Purpose |
| --- | --- | --- |
| Supabase project config | `supabase/config.jsonc` | Local CLI defaults; email confirmations off, local site URL `http://localhost:3000`, seed disabled. |
| Env template | `.env.example` | Names and explanations for the five runtime variables. |
| One-command orchestrator | `scripts/deploy.ps1` | Links Supabase, dry-runs/applies migrations, writes `.env.local`, sets Vercel env vars, deploys, and checks `/api/health`. |
| Vercel env pusher | `scripts/setup-vercel-env.ps1` | Pushes the env file to production, preview, and development; marks secrets sensitive. |
| Health endpoint | `src/app/api/health/route.ts` | Reports which required variables are present without revealing values. Returns 200 when configured, 503 otherwise. |
| Cron config | `vercel.json` | Calls `/api/reminders/deliver` every 5 minutes; Vercel sends `CRON_SECRET` as a Bearer token. |
| npm shortcuts | `package.json` | `npm run supabase:*`, `npm run vercel:*`, `npm run deploy:setup`, `npm run check`. |

This workstation has `vercel` 69.12.0 and `supabase` 3.8.0 installed globally. Docker is not installed, so use the hosted Supabase project rather than `npm run supabase:start`.

## 1. Authenticate the CLIs

Run once in a terminal:

```powershell
supabase login
vercel login
```

Non-interactive alternatives: set `SUPABASE_ACCESS_TOKEN` and `VERCEL_TOKEN` in the shell environment (do not commit them or put them in `.env.local`). Verify with:

```powershell
supabase projects list
vercel whoami
```

## 2. Create or choose the Supabase project

Create `personal-os` in the [Supabase dashboard](https://supabase.com/dashboard), or with the CLI:

```powershell
supabase orgs list
supabase projects create personal-os --org-id <org-id> --db-password <database-password> --region <region>
```

Record the project ref and the database password. The database password is set at creation (or reset under Project Settings → Database) and is separate from the API keys.

If you already have a project, keep its ref and database password handy.

## 3. Back up before changing the schema

The hardening migration is `supabase/migrations/20261230120000_production_hardening.sql`. Before applying anything to an existing project, take a provider-supported backup/snapshot and record its identifier. For a brand-new empty project this is low risk, but the runbook still dry-runs first.

## 4. Run the orchestrator

From the repository root:

```powershell
# Safe first run: links, checks migrations with a dry-run, writes .env.local,
# pushes Vercel env vars, and creates a preview deployment.
npm run deploy:setup -- -ProjectRef <project-ref> -DbPassword <database-password>

# Full production run after reviewing the dry-run and backup:
npm run deploy:setup -- -ProjectRef <project-ref> -DbPassword <database-password> -ApplyMigrations -Prod
```

What the script does:

1. Verifies Supabase and Vercel authentication.
2. Resolves the project ref from the project named `personal-os`, the only project, or `-ProjectRef`. (`-DbPassword` falls back to `SUPABASE_DB_PASSWORD`.)
3. Runs `supabase link`, `supabase migration list --remote`, and `supabase db push --remote --dry-run`.
4. Applies migrations only when `-ApplyMigrations` is passed.
5. Reads the publishable and service/secret keys through `supabase projects api-keys --reveal --output json`, writes `.env.local`, and generates `CRON_SECRET` if missing. Secrets are not printed.
6. Links the Vercel project (`personal-os` or the directory name if that fails) and pushes the env vars to production, preview, and development.
7. Deploys a preview, or production with `-Prod`, then requests `/api/health`.

If automatic API-key reading fails, copy `.env.example` to `.env.local`, fill in the three Supabase values from Project Settings → API, and rerun the script; existing `.env.local` values are reused.

### Manual equivalent

```powershell
supabase link --project-ref <project-ref>
supabase migration list --remote
supabase db push --remote --dry-run
supabase db push --remote --include-all

# Fill .env.local from .env.example first.
vercel link --yes --project personal-os
npm run vercel:env
vercel deploy --prod --yes
```

## 5. Configure Supabase Auth URLs

In Supabase dashboard → Authentication → URL Configuration:

- **Site URL**: `https://<your-production-domain>` (the `https://...vercel.app` URL printed by the deploy or attached to the project).
- **Redirect URLs**: add `https://<your-production-domain>/**` and keep `http://localhost:3000/**` for local development.

The login page uses password auth. If **Confirm email** is enabled (the hosted default), sign-up does not immediately create a session; the user must confirm through email and then sign in. For a personal single-user deployment, either disable Confirm email or configure custom SMTP so confirmation emails are delivered. After sign-up confirmation, the app expects the user to return to the site and sign in.

## 6. Reminder cron on Vercel

`vercel.json` schedules `/api/reminders/deliver` every 5 minutes. The route accepts `Authorization: Bearer <REMINDER_WORKER_SECRET or CRON_SECRET>` and Vercel Cron automatically sends the `CRON_SECRET` value when that variable exists in the project.

- **Vercel Hobby** cron schedules are limited to once per day. If the deployment is on Hobby, either upgrade to Pro for 5-minute delivery or use an external scheduler (for example cron-job.org or a GitHub Actions schedule) to call `GET https://<your-domain>/api/reminders/deliver` every 5 minutes with `Authorization: Bearer <REMINDER_WORKER_SECRET>` and set `REMINDER_WORKER_SECRET` in Vercel.
- When `REMINDER_WORKER_SECRET` is set it takes precedence over `CRON_SECRET` in the route, so an external worker can use it while Vercel Cron uses `CRON_SECRET`.
- Environment variable changes require a new deployment to take effect.

Quick checks:

```powershell
# Unauthorized request should return 401.
curl.exe -i https://<your-domain>/api/reminders/deliver

# Authorized request should return 200 with delivered/checked counts.
curl.exe -i -H "Authorization: Bearer <secret>" https://<your-domain>/api/reminders/deliver
```

## 7. Post-deploy verification

- `GET https://<your-domain>/api/health` returns 200 with `"ok": true`. A 503 lists missing variables.
- `/login` renders; create an account and sign in, then reload `/dashboard`.
- Create a project, task, checklist/subtask, tag, reminder, and research session; confirm each persists.
- Verify RLS with two users: a second account must not read or mutate the first user's rows. Ownership guards also reject cross-user task→project, child→task, and task→tag links.
- Confirm the reminder worker creates notifications and marks reminders delivered once (idempotent on retry).
- Confirm provider backups/PITR and record the restore procedure. Run the live checks in `docs/production-hardening.md` (deployed headers, monitoring, backup drill).

## Troubleshooting

- **`supabase link` or migration commands ask for the database password**: pass `-DbPassword` (or set `SUPABASE_DB_PASSWORD`). Reset the password in the Supabase dashboard if it is lost.
- **Migration dry-run reports history drift**: reconcile remote migration history first; do not manually mark migration rows applied.
- **No project auto-selected**: pass `-ProjectRef <ref>`; `supabase projects list` shows refs.
- **Vercel CLI not linked**: run `vercel link` interactively, then rerun `npm run deploy:setup`.
- **Preview `/api/health` returns 401**: Vercel Deployment Protection can block unauthenticated requests to preview URLs; check the production URL instead.
- **`/api/health` reports missing values**: confirm the env vars exist for the deployed environment (`vercel env ls`) and redeploy.
