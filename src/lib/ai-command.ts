import { addCalendarDays, getZonedParts, zonedDateTimeToUtc } from '@/lib/timezone'

export type AIParsedToolCall = {
  id: string
  name: 'create_task' | 'create_subtask' | 'create_checklist_item' | 'create_reminder'
  arguments: Record<string, unknown>
}

export type AIParsedMessage = {
  content: string
  toolCalls: AIParsedToolCall[]
}

type RecentTask = { id: string; title: string }

const WEEKDAYS: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
}

function parseTimeOfDay(text: string): { hour: number; minute: number } | null {
  const match = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/.exec(text)
  if (!match) return null
  const hourValue = Number(match[1])
  const minute = match[2] ? Number(match[2]) : 0
  if (minute > 59) return null
  if (match[3]) {
    if (hourValue < 1 || hourValue > 12) return null
    let hour = hourValue % 12
    if (match[3] === 'pm') hour += 12
    return { hour, minute }
  }
  if (match[2] && hourValue <= 23) return { hour: hourValue, minute }
  return null
}

/**
 * Parses deterministic reminder phrases ("in 10 minutes", "5pm", "17:30",
 * "tomorrow at 9am") into an absolute instant using the selected IANA timezone.
 * Returns null when the phrase is not understood or refers to a past time today.
 */
export function parseReminderInstant(input: string, now: Date, timeZone: string): Date | null {
  const text = input.trim().toLowerCase().replace(/^at\s+/, '').replace(/\s+/g, ' ')
  const relative = /^in\s+(\d{1,3})\s*(minute|minutes|min|mins|hour|hours|hr|hrs|day|days)$/.exec(text)
  if (relative) {
    const amount = Number(relative[1])
    if (amount <= 0) return null
    const unit = relative[2]
    const unitMs = unit.startsWith('min') ? 60_000 : unit.startsWith('h') ? 3_600_000 : 86_400_000
    return new Date(now.getTime() + amount * unitMs)
  }

  const absolute = /^(?:(today|tomorrow)\s+)?(?:at\s+)?(.+)$/.exec(text)
  if (!absolute) return null
  const dayWord = absolute[1]
  const time = parseTimeOfDay(absolute[2].trim())
  if (!time) return null

  const current = getZonedParts(now, timeZone)
  let date = { year: current.year, month: current.month, day: current.day }
  if (dayWord === 'tomorrow') date = addCalendarDays(date, 1)

  const toInstant = (target: typeof date) => zonedDateTimeToUtc({
    ...target,
    hour: time.hour,
    minute: time.minute,
    second: 0,
    millisecond: 0,
  }, timeZone)

  let candidate = toInstant(date)
  if (candidate.getTime() <= now.getTime()) {
    if (dayWord === 'today') return null
    if (dayWord === 'tomorrow') return candidate.getTime() <= now.getTime() ? null : candidate
    candidate = toInstant(addCalendarDays(date, 1))
  }
  return candidate.getTime() > now.getTime() ? candidate : null
}

function parseDueInstant(dayText: string, now: Date, timeZone: string): Date | null {
  const normalized = dayText.toLowerCase().replace(/\s+/g, ' ')
  const current = getZonedParts(now, timeZone)
  let date = { year: current.year, month: current.month, day: current.day }

  if (normalized === 'tomorrow') date = addCalendarDays(date, 1)
  else if (normalized === 'next week') date = addCalendarDays(date, 7)
  else if (normalized !== 'today') {
    const targetDay = WEEKDAYS[normalized]
    if (targetDay === undefined) return null
    const diff = (targetDay - current.weekday + 7) % 7 || 7
    date = addCalendarDays(date, diff)
  }

  const dueAtNine = zonedDateTimeToUtc({ ...date, hour: 9, minute: 0, second: 0, millisecond: 0 }, timeZone)
  if (normalized === 'today' && dueAtNine.getTime() <= now.getTime()) {
    return new Date(now.getTime() + 60 * 60 * 1000)
  }
  return dueAtNine
}

export function parseAIMessage(
  content: string,
  recentTasks: RecentTask[],
  now = new Date(),
  timeZone = 'UTC',
): AIParsedMessage {
  const text = content.trim()
  const toolCalls: AIParsedToolCall[] = []
  let callIndex = 0

  // Match "create task <title>" patterns
  const createTaskMatch = text.match(/^(?:create|add|new)\s+(?:(?:an?\s+)?(?:urgent|high|low|minor|important)\s+)?task\s+(.+)/i)
  if (createTaskMatch) {
    const title = createTaskMatch[1].trim().slice(0, 300)
    let priority = 'MEDIUM'
    if (/\b(urgent|high|important)\b/i.test(text)) priority = 'HIGH'
    else if (/\b(low|minor)\b/i.test(text)) priority = 'LOW'

    let dueAt: string | null = null
    const dueMatch = text.match(/(?:due|by|at)\s+(today|tomorrow|next\s+week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)/i)
    if (dueMatch) {
      const target = parseDueInstant(dueMatch[1], now, timeZone)
      if (target) dueAt = target.toISOString()
    }

    toolCalls.push({
      id: `call_${++callIndex}`,
      name: 'create_task',
      arguments: { title, priority, estimated_minutes: null, due_at: dueAt, project_id: null },
    })
    return {
      content: `I'll create a task: "${title}"${dueAt ? ` due ${dueAt.slice(0, 10)}` : ''}.`,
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
      const instant = parseReminderInstant(remindTime, now, timeZone)
      if (!instant) {
        return {
          content: `I couldn't understand the reminder time "${remindTime}". Try "in 10 minutes", "at 5pm", or "tomorrow at 9am".`,
          toolCalls: [],
        }
      }
      toolCalls.push({
        id: `call_${++callIndex}`,
        name: 'create_reminder',
        arguments: { task_id: task.id, remind_at: instant.toISOString() },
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
        arguments: { title: 'Draft outline', task_id: task.id },
      })
      toolCalls.push({
        id: `call_${++callIndex}`,
        name: 'create_checklist_item',
        arguments: { title: 'Review and finalize', task_id: task.id },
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

  return {
    content: 'I can help you with:\n- "Create task [title]" - create a new task\n- "Remind me about [task] at [time]" - set a reminder\n- "Break down [task]" - split a task into subtasks and checklist items\n\nWhat would you like to do?',
    toolCalls: [],
  }
}
