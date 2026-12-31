import { createClient } from '@/lib/supabase/server'
import { parseResearchResultInput } from '@/lib/api-input'
import { readJsonBody } from '@/lib/request-body'
import { getResearchSession, saveResearchResult, updateResearchSessionStatus } from '@/lib/research-service'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const parsedBody = await readJsonBody(req, 131_072)
  if (!parsedBody.ok) return Response.json({ error: parsedBody.error }, { status: parsedBody.status })
  const input = parseResearchResultInput(parsedBody.value)
  if (!input.ok) return Response.json({ error: input.error }, { status: 400 })

  let sessionExists = false
  try {
    const session = await getResearchSession(input.value.session_id)
    if (!session) return Response.json({ error: 'Session not found' }, { status: 404 })
    sessionExists = true
    await saveResearchResult(input.value)
    await updateResearchSessionStatus(input.value.session_id, 'completed')
    return Response.json({ ok: true })
  } catch (err) {
    if (sessionExists) {
      await updateResearchSessionStatus(input.value.session_id, 'failed').catch(() => { /* ignore */ })
    }
    return Response.json({ error: err instanceof Error ? err.message : 'Failed to save result' }, { status: 500 })
  }
}
