export const dynamic = 'force-dynamic'

/**
 * Deployment smoke-check endpoint. Reports only whether required environment
 * configuration is present; never returns secret values.
 */
export async function GET() {
  const hasSupabaseUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL)
  const hasPublishableKey = Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
  const hasServiceRoleKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY)
  const hasReminderSecret = Boolean(process.env.REMINDER_WORKER_SECRET || process.env.CRON_SECRET)

  const missing: string[] = []
  if (!hasSupabaseUrl) missing.push('NEXT_PUBLIC_SUPABASE_URL')
  if (!hasPublishableKey) missing.push('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY')
  if (!hasServiceRoleKey) missing.push('SUPABASE_SERVICE_ROLE_KEY')
  if (!hasReminderSecret) missing.push('CRON_SECRET or REMINDER_WORKER_SECRET')

  return Response.json(
    {
      ok: missing.length === 0,
      configured: {
        supabaseUrl: hasSupabaseUrl,
        supabasePublishableKey: hasPublishableKey,
        supabaseServiceRoleKey: hasServiceRoleKey,
        reminderWorkerSecret: hasReminderSecret,
      },
      missing,
    },
    { status: missing.length === 0 ? 200 : 503 },
  )
}
