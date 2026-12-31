import { createClient } from '@/lib/supabase/server'
import { parseAIToolCall } from '@/lib/api-input'
import { readJsonBody } from '@/lib/request-body'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const parsedBody = await readJsonBody(req, 8_192)
  if (!parsedBody.ok) return Response.json({ error: parsedBody.error }, { status: parsedBody.status })
  const parsedCall = parseAIToolCall(parsedBody.value)
  if (!parsedCall.ok) return Response.json({ success: false, error: parsedCall.error }, { status: 400 })

  const { name, arguments: args } = parsedCall.value

  try {
    switch (name) {
      case 'create_task': {
        const { createTask } = await import('@/lib/tasks')
        const task = await createTask({
          title: String(args.title),
          priority: args.priority as 'LOW' | 'MEDIUM' | 'HIGH',
          estimated_minutes: (args.estimated_minutes as number | null) ?? null,
          due_at: (args.due_at as string | null) ?? null,
          project_id: (args.project_id as string | null) ?? null,
          recurrence_rule: null,
        })
        return Response.json({ success: true, data: task })
      }
      case 'create_subtask': {
        const { createSubtask } = await import('@/lib/subtask-service')
        const subtask = await createSubtask({
          title: String(args.title),
          task_id: String(args.task_id),
        })
        return Response.json({ success: true, data: subtask })
      }
      case 'create_checklist_item': {
        const { createChecklist } = await import('@/lib/checklist-service')
        const item = await createChecklist({ title: String(args.title) }, String(args.task_id))
        return Response.json({ success: true, data: item })
      }
      case 'create_reminder': {
        const { createReminder } = await import('@/lib/reminders')
        const reminder = await createReminder({
          task_id: String(args.task_id),
          remind_at: String(args.remind_at),
        })
        return Response.json({ success: true, data: reminder })
      }
    }
  } catch (err) {
    return Response.json({ success: false, error: err instanceof Error ? err.message : 'Tool execution failed' }, { status: 500 })
  }
}
