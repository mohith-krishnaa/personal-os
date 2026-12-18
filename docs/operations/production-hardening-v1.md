# Production Hardening V1

This checkpoint adds baseline HTTP response security headers to all Vercel routes in vercel.json: content-type sniffing protection, clickjacking protection, strict referrer handling, unused browser-feature denial, cross-domain policy denial, and one-year HSTS.

The header configuration is Vercel-specific. Local development and deployments on other hosts do not inherit it. HSTS is sent only by the HTTPS deployment; it does not include subdomains. No Content Security Policy is set here because Personal OS connects to a runtime-configured Supabase origin and can use a local Ollama server; an accurate CSP needs verified deployment origins and browser-flow testing before enforcement.

## Observability and recovery

- GitHub Actions remains the release gate for migration replay/RLS, hierarchy, application tests, typecheck, and build.
- Hosting runtime logs and Supabase's read-only health/advisor tools remain the operational signals; this change does not add a paid telemetry provider or collect user task data.
- The Organization V1 backup/restore runbooks remain required before any production migration or PR merge.
- Reminder delivery timezone/DST semantics remain undefined for recurring local-time expectations. The current one-time scheduled timestamps are instants; do not infer a recurrence policy without a product decision.

## Verification

A regression test parses the Vercel configuration and checks the full-route header rule plus the existing reminder cron. GitHub CI validates the configuration test and production build. Vercel preview/runtime header behavior still needs to be confirmed on an actual deployment before a production release.
