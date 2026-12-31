import type { RecurrenceRule, TaskPriority } from '@/types/task'

export type CreateTaskInput = {
  title: string
  priority?: TaskPriority
  estimated_minutes?: number | null
  due_at?: string | null
  scheduled_start?: string | null
  scheduled_end?: string | null
  project_id?: string | null
}

export type TaskUpdateInput = CreateTaskInput & {
  recurrence_rule?: RecurrenceRule | null
  recurrence_until?: string | null
}

export type NormalizedTaskFields = {
  title: string
  priority: TaskPriority
  estimated_minutes: number | null
  due_at: string | null
  scheduled_start: string | null
  scheduled_end: string | null
  project_id: string | null
}

export type NormalizedTaskUpdate = NormalizedTaskFields & {
  recurrence_rule: RecurrenceRule | null
  recurrence_until: string | null
}

const PRIORITIES: TaskPriority[] = ['LOW', 'MEDIUM', 'HIGH']

function optionalDate(value: string | null | undefined, label: string): string | null {
  if (value === undefined || value === null) return null
  if (typeof value !== 'string' || !value.trim() || Number.isNaN(Date.parse(value))) {
    throw new Error(`${label} is invalid.`)
  }
  return value
}

function optionalId(value: string | null | undefined, label: string): string | null {
  if (value === undefined || value === null) return null
  if (typeof value !== 'string') throw new Error(`${label} is invalid.`)
  const trimmed = value.trim()
  if (trimmed.length > 100) throw new Error(`${label} is invalid.`)
  return trimmed || null
}

export function normalizeTaskInput(input: CreateTaskInput): NormalizedTaskFields {
  const title = typeof input.title === 'string' ? input.title.trim() : ''
  if (!title) throw new Error('Task title is required.')
  if (title.length > 300) throw new Error('Task title must be 300 characters or fewer.')

  const priority = input.priority ?? 'MEDIUM'
  if (!PRIORITIES.includes(priority)) throw new Error('Task priority is invalid.')

  if (input.estimated_minutes != null && (!Number.isFinite(input.estimated_minutes) || input.estimated_minutes <= 0)) {
    throw new Error('Estimated minutes must be greater than zero.')
  }

  const dueAt = optionalDate(input.due_at, 'Due date')
  const scheduledStart = optionalDate(input.scheduled_start, 'Scheduled start')
  const scheduledEnd = optionalDate(input.scheduled_end, 'Scheduled end')
  if (scheduledStart && scheduledEnd && Date.parse(scheduledEnd) <= Date.parse(scheduledStart)) {
    throw new Error('Scheduled end must be after scheduled start.')
  }

  return {
    title,
    priority,
    estimated_minutes: input.estimated_minutes ?? null,
    due_at: dueAt,
    scheduled_start: scheduledStart,
    scheduled_end: scheduledEnd,
    project_id: optionalId(input.project_id, 'Project id'),
  }
}

/**
 * Explicitly copies only supported update fields so unexpected keys supplied to
 * a server action (for example user_id or status) can never reach the database.
 */
export function normalizeTaskUpdateInput(input: TaskUpdateInput): NormalizedTaskUpdate {
  const fields = normalizeTaskInput(input)
  const recurrenceUntil = optionalDate(input.recurrence_until, 'Recurrence end date')
  return {
    ...fields,
    recurrence_rule: input.recurrence_rule ?? null,
    recurrence_until: recurrenceUntil,
  }
}
