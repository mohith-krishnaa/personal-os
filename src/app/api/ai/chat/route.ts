import { createClient } from '@/lib/supabase/server'
import { parseAIChatInput } from '@/lib/api-input'
import { parseAIMessage } from '@/lib/ai-command'
import { readJsonBody } from '@/lib/request-body'

export const dynamic = 'force-dynamic'

// Rule-based AI command parser. Works without external API keys.
// Task context is loaded server-side so the assistant cannot be pointed at
// another user's task ids by a crafted request body.
export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const parsedBody = await readJsonBody(req, 65_536)
  if (!parsedBody.ok) return Response.json({ error: parsedBody.error }, { status: parsedBody.status })

  const input = parseAIChatInput(parsedBody.value)
  if (!input.ok) return Response.json({ error: input.error }, { status: 400 })

  const { data: recentTasks, error } = await supabase
    .from('tasks')
    .select('id, title')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) return Response.json({ error: error.message }, { status: 500 })

  const result = parseAIMessage(
    input.value.lastUserMessage,
    (recentTasks ?? []) as { id: string; title: string }[],
    new Date(),
    input.value.timeZone,
  )

  return Response.json({ content: result.content, toolCalls: result.toolCalls })
}
