import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

// Simple rule-based AI parser. Works without external API keys.
// Can be upgraded to use an LLM when an API key is configured.
function parseMessage(content: string, recentTasks: { id: string; title: string }[]): {
  content: string
  toolCalls: { id: string; name: string; arguments: Record<string, unknown> }[]
} {
  const text = content.trim()
  const toolCalls: { id: string; name: string; arguments: Record<string, unknown> }[] = []
  let callIndex = 0

  // Match "create task <title>" patterns
  const createTaskMatch = text.match(/^(?:create|add|new)\s+(?:a\s+)?task\s+(.+)/i)
  if (createTaskMatch) {
    const title = createTaskMatch[1].trim()
    let priority = 'MEDIUM'
    if (/\b(urgent|high|important)\b/i.test(text)) priority = 'HIGH'
    else if (/\b(low|minor)\b/i.test(text)) priority = 'LOW'

    let dueAt: string | null = null
    const dueMatch = text.match(/(?:due|by|at)\s+(today|tomorrow|next\s+week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)/i)
    if (dueMatch) {
      const day = dueMatch[1].toLowerCase()
      const now = new Date()
      let target = new Date(now)
      if (day === 'tomorrow') target.setDate(now.getDate() + 1)
      else if (day === 'next week') target.setDate(now.getDate() + 7)
      else {
        const weekdays: Record<string, number> = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 }
        const targetDay = weekdays[day]
        if (targetDay !== undefined) {
          const diff = (targetDay - now.getDay() + 7) % 7 || 7
          target.setDate(now.getDate() + diff)
        }
      }
      target.setHours(9, 0, 0, 0)
      dueAt = target.toISOString()
    }

    toolCalls.push({
      id: `call_${++callIndex}`,
      name: 'create_task',
      arguments: { title, priority, estimated_minutes: null, due_at: dueAt, project_id: null },
    })
    return {
      content: `I'll create a task: "${title}"${dueAt ? ` due ${new Date(dueAt).toLocaleDateString()}` : ''}.`,
      toolCalls,
    }
  }

  // Match "remind me about <task> at <time>" patterns
  const remindMatch = text.match(/remind\s+me\s+about\s+(.+?)\s+at\s+(.+)/i)
  if (remindMatch) {
    const taskTitle = remindMatch[1].trim()
    const remindTime = remindMatch[2].trim()
    const task = recentTasks.find(t => t.title.toLowerCase().includes(taskTitle.toLowerCase()))
    if (task) {
      toolCalls.push({
        id: `call_${++callIndex}`,
        name: 'create_reminder',
        arguments: { task_id: task.id, remind_at: new Date().toISOString() },
      })
      return {
        content: `I'll set a reminder for "${task.title}" at ${remindTime}.`,
        toolCalls,
      }
    }
    return {
      content: `I couldn't find a task matching "${taskTitle}". Try being more specific or create the task first.`,
      toolCalls: [],
    }
  }

  // Match "break down <task>" patterns
  const breakdownMatch = text.match(/break\s+(?:it\s+)?down\s+(.+)/i)
  if (breakdownMatch) {
    const taskTitle = breakdownMatch[1].trim()
    const task = recentTasks.find(t => t.title.toLowerCase().includes(taskTitle.toLowerCase()))
    if (task) {
      toolCalls.push({
        id: `call_${++callIndex}`,
        name: 'create_subtask',
        arguments: { title: `Research and plan: ${taskTitle}`, task_id: task.id },
      })
      toolCalls.push({
        id: `call_${++callIndex}`,
        name: 'create_checklist_item',
        arguments: { title: `Draft outline`, task_id: task.id },
      })
      toolCalls.push({
        id: `call_${++callIndex}`,
        name: 'create_checklist_item',
        arguments: { title: `Review and finalize`, task_id: task.id },
      })
      return {
        content: `I've broken down "${task.title}" into subtasks and checklist items.`,
        toolCalls,
      }
    }
    return {
      content: `I couldn't find a task matching "${taskTitle}".`,
      toolCalls: [],
    }
  }

  // Default response
  return {
    content: `I can help you with:\n• "Create task [title]" — create a new task\n• "Remind me about [task] at [time]" — set a reminder\n• "Break down [task]" — split a task into subtasks and checklist items\n\nWhat would you like to do?`,
    toolCalls: [],
  }
}

export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })

  const body = await req.json()
  const { messages, recentTasks = [] } = body

  const lastUserMsg = [...messages].reverse().find((m: any) => m.role === 'user')
  if (!lastUserMsg) {
    return new Response(JSON.stringify({ error: 'No user message found' }), { status: 400 })
  }

  const result = parseMessage(lastUserMsg.content, recentTasks as { id: string; title: string }[])

  return new Response(JSON.stringify({
    content: result.content,
    toolCalls: result.toolCalls,
  }), {
    headers: { 'Content-Type': 'application/json' },
  })
}