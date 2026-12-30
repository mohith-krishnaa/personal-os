import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })

  const { name, arguments: args } = await req.json()

  try {
    switch (name) {
      case 'create_task': {
        const { createTask } = await import('@/lib/tasks')
        const task = await createTask({
          title: String(args.title),
          priority: (args.priority as any) ?? 'MEDIUM',
          estimated_minutes: args.estimated_minutes ? Number(args.estimated_minutes) : null,
          due_at: args.due_at ? String(args.due_at) : null,
          project_id: args.project_id ? String(args.project_id) : null,
          recurrence_rule: null,
        })
        return new Response(JSON.stringify({ success: true, data: task }), {
          headers: { 'Content-Type': 'application/json' },
        })
      }
      case 'create_subtask': {
        const { createSubtask } = await import('@/lib/subtask-service')
        const subtask = await createSubtask({
          title: String(args.title),
          task_id: args.task_id ? String(args.task_id) : undefined,
        })
        return new Response(JSON.stringify({ success: true, data: subtask }), {
          headers: { 'Content-Type': 'application/json' },
        })
      }
      case 'create_checklist_item': {
        const { createChecklist } = await import('@/lib/checklist-service')
        const item = await createChecklist({ title: String(args.title) }, String(args.task_id))
        return new Response(JSON.stringify({ success: true, data: item }), {
          headers: { 'Content-Type': 'application/json' },
        })
      }
      case 'create_reminder': {
        const { createReminder } = await import('@/lib/reminders')
        const reminder = await createReminder({
          task_id: String(args.task_id),
          remind_at: String(args.remind_at),
        })
        return new Response(JSON.stringify({ success: true, data: reminder }), {
          headers: { 'Content-Type': 'application/json' },
        })
      }
      default:
        return new Response(JSON.stringify({ success: false, error: `Unknown tool: ${name}` }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        })
    }
  } catch (err) {
    return new Response(JSON.stringify({ success: false, error: err instanceof Error ? err.message : 'Tool execution failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }
}