import { createClient } from '@/lib/supabase/server'
import { getAdaptiveInsights } from '@/lib/adaptive-service'

export const dynamic = 'force-dynamic'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })

  try {
    const { suggestions } = await getAdaptiveInsights(user.id)
    return new Response(JSON.stringify({ suggestions }), {
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : 'Failed to get suggestions' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }
}