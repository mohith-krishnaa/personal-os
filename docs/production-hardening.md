# Production hardening runbook

This runbook separates repository checks from live-environment checks. The production-hardening migration is **not applied by this repository change**; review and backup the target Supabase project before applying it.

## Repository changes in this milestone

- Research extraction/search now use a bounded HTTP(S) fetcher that rejects private/reserved addresses, pins DNS results for the request, revalidates every redirect, enforces timeouts and body limits, and accepts only HTML/plain text.
- Request JSON bodies are streamed with explicit limits and shape validation across the API surface: research search/extraction (8 KiB), AI chat (64 KiB, server-loaded task context, IANA timezone), AI tool execution (8 KiB, allowlisted tools and validated arguments), research sessions (8 KiB), and research results (128 KiB, bounded answer and citations).
- Task updates copy only supported fields, project links are ownership-checked in the service layer, subtask/checklist creation verifies task ownership, and research writes verify session ownership before writing.
- AI reminder commands now convert phrases such as "in 30 minutes", "5pm", "17:30", or "tomorrow at 9am" into a future UTC instant using the browser's IANA timezone instead of scheduling at the current instant; unparseable times do not create a tool call.
- Project/task, checklist/subtask, and task/tag ownership relationships are enforced in the database migration in addition to RLS checks.
- The organization migration now uses a valid expression-based unique index for case-insensitive tag names and valid policy-expression syntax.
- CI uses `npm ci`; dependencies are exact-version pinned; common browser security headers are configured.
- New recurrence rules store the user's IANA timezone and preserve local wall-clock time across DST changes. Legacy rules without a timezone continue to advance in UTC. Reminder wall-clock input is converted in the selected timezone, and reminder lists display in the reminder's timezone.
- Tests cover public/private address checks, external-fetch input rejection, bounded request bodies, reminder timezone validation, recurrence/reminder DST conversion behavior, API input validation, AI command/time parsing, and task update field normalization.

## Before applying the Supabase migration

1. Confirm the project URL/ref and ensure the intended project is selected; never paste service-role keys into a shell command or commit them.
2. Take and record a provider-supported database backup/snapshot. Record its timestamp and verify that a restore path is available.
3. Compare local and remote history with `supabase migration list --remote` and inspect the exact SQL diff. Resolve any history drift before pushing.
4. Run the migration against a non-production clone first. Verify RLS behavior using two test users and verify that cross-user project/task, child/task, and task/tag links are rejected.
5. Inspect existing data for ownership inconsistencies before enabling the new guards. Example read-only checks:

```sql
select t.id, t.user_id, p.user_id as project_user_id
from public.tasks t
join public.projects p on p.id = t.project_id
where t.user_id <> p.user_id;

select s.id, s.user_id, t.user_id as task_user_id
from public.subtasks s
join public.tasks t on t.id = s.task_id
where s.user_id <> t.user_id;

select c.id, c.user_id, t.user_id as task_user_id
from public.checklists c
join public.tasks t on t.id = c.task_id
where c.user_id <> t.user_id;

select tt.task_id, tt.tag_id, t.user_id as task_user_id, g.user_id as tag_user_id
from public.task_tags tt
join public.tasks t on t.id = tt.task_id
join public.tags g on g.id = tt.tag_id
where t.user_id <> g.user_id;
```

6. Apply only after review using the team's normal Supabase migration process. Verify the migration history and constraints afterward; do not treat a local build as proof of remote schema state.
7. Exercise login, task/project linking, checklist/subtask writes, tags, reminder delivery, and research search/extraction in staging.

## Backup and recovery expectations

- Confirm the Supabase plan's backup/PITR retention and document the account/project owner responsible for restore access; this repository cannot verify provider settings.
- Before schema changes, record the backup/snapshot identifier and point-in-time restore instructions in the deployment record.
- Test restoration to a separate project at least once before relying on it. Validate login, RLS, data counts, and the migration ledger before directing traffic to a restored project.
- Keep migrations forward-only. If a migration fails, stop, preserve the error and migration history, restore or repair in a reviewed change, and do not manually mark it applied without validating the resulting schema.

## CI and deployment verification

- Local gate: `npm ci`, `npm test`, `npx tsc --noEmit`, `npm run build`, and `npm audit --omit=dev --audit-level=high`.
- Confirm the GitHub Actions run for the exact pushed commit is green before merge/release.
- Verify browser headers on the deployed HTTPS origin. HSTS is deliberately not set here: enable it only after confirming HTTPS coverage for every affected hostname. A CSP is also not asserted until the app's script/style requirements are reviewed.
- Configure and test production error monitoring/alerting and backup alerts in the deployment/provider consoles; those settings are external to this repository.

## Known remaining product hardening

- Recurrence rules created in the dashboard preserve local wall-clock time in their stored IANA timezone; legacy rules without a timezone remain UTC-based. Nonexistent spring-forward wall times use compatible disambiguation (moved forward across the gap), and ambiguous fall-back times use the earlier instant.
- Live Supabase migration state, provider backups, production error monitoring, and deployed HTTP headers must be verified by an operator with the relevant project/deployment access.
