import { createClient } from '@/lib/supabase/server'
import { saveResearchResult, updateResearchSessionStatus } from '@/lib/research-service'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })

  const body = await req.json()
  const { session_id, answer, citations } = body

  if (!session_id || !answer) {
    return new Response(JSON.stringify({ error: 'Session ID and answer are required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  try {
    await saveResearchResult({ session_id, answer, citations: citations ?? [] })
    await updateResearchSessionStatus(session_id, 'completed')
    return new Response(JSON.stringify({ ok: true }), {
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (err) {
    await updateResearchSessionStatus(session_id, 'failed').catch(() => { /* ignore */ })
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : 'Failed to save result' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }
}