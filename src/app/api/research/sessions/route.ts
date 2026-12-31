import { createClient } from '@/lib/supabase/server'
import { parseResearchSessionInput } from '@/lib/api-input'
import { readJsonBody } from '@/lib/request-body'
import { createResearchSession, listResearchSessions } from '@/lib/research-service'

export const dynamic = 'force-dynamic'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const sessions = await listResearchSessions()
    return Response.json({ sessions })
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : 'Failed to list sessions' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const parsedBody = await readJsonBody(req, 8_192)
  if (!parsedBody.ok) return Response.json({ error: parsedBody.error }, { status: parsedBody.status })
  const input = parseResearchSessionInput(parsedBody.value)
  if (!input.ok) return Response.json({ error: input.error }, { status: 400 })

  try {
    const session = await createResearchSession(input.value)
    return Response.json({ session }, { status: 201 })
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : 'Failed to create session' }, { status: 500 })
  }
}
