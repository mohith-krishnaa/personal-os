export type ScheduleTask = {
  id: string
  title: string
  status: string
  priority: string
  due_at: string | null
  scheduled_start: string | null
  scheduled_end: string | null
  estimated_minutes: number | null
  created_at: string
  parent_task_id: string | null
}

export type ScheduleOptions = {
  startDate: string
  workdayStart: string
  workdayEnd: string
  weekdays: number[]
  horizonDays: number
  defaultMinutes: number
  includeBacklog: boolean
  now?: Date
}

export type ScheduleProposal = {
  taskId: string
  title: string
  start: string
  end: string
  minutes: number
  usesDefault: boolean
}

export type SchedulePlan = {
  proposals: ScheduleProposal[]
  unscheduled: Array<{ taskId: string; title: string; reason: string }>
}

function parseClock(value: string) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value)
  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}

function parseLocalDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  if (date.getFullYear() !== Number(match[1]) || date.getMonth() !== Number(match[2]) - 1 || date.getDate() !== Number(match[3])) return null
  return date
}

function dateKey(date: Date) {
  return [date.getFullYear().toString().padStart(4, '0'), (date.getMonth() + 1).toString().padStart(2, '0'), date.getDate().toString().padStart(2, '0')].join('-')
}

function atMinutes(date: Date, minute: number) {
  const result = new Date(date)
  result.setHours(Math.floor(minute / 60), minute % 60, 0, 0)
  return result
}

function interval(task: ScheduleTask) {
  if (!task.scheduled_start || !task.scheduled_end) return null
  const start = Date.parse(task.scheduled_start)
  const end = Date.parse(task.scheduled_end)
  return Number.isFinite(start) && Number.isFinite(end) && end > start ? { start, end } : null
}

export function buildAdaptiveSchedule(tasks: ScheduleTask[], options: ScheduleOptions): SchedulePlan {
  const startDate = parseLocalDate(options.startDate)
  const startMinute = parseClock(options.workdayStart)
  const endMinute = parseClock(options.workdayEnd)
  const now = options.now ?? new Date()
  if (!startDate || dateKey(startDate) < dateKey(now) || startMinute === null || endMinute === null || endMinute <= startMinute ||
    !Number.isInteger(options.horizonDays) || options.horizonDays < 1 || options.horizonDays > 14 ||
    !Number.isInteger(options.defaultMinutes) || options.defaultMinutes < 5 || options.defaultMinutes > 480 ||
    !Array.isArray(options.weekdays) || options.weekdays.some(day => !Number.isInteger(day) || day < 0 || day > 6)) {
    throw new Error('Choose a valid date, work window, planning range, and task duration.')
  }

  const proposals: ScheduleProposal[] = []
  const unscheduled: SchedulePlan['unscheduled'] = []
  const children = new Set(tasks.flatMap(task => task.parent_task_id ? [task.parent_task_id] : []))
  const busy = tasks.flatMap(task => {
    if (task.status === 'CANCELLED') return []
    const range = interval(task)
    return range ? [{ ...range, taskId: task.id }] : []
  })

  const candidates = tasks.filter(task =>
    ['TODO', 'IN_PROGRESS'].includes(task.status) ||
    (options.includeBacklog && task.status === 'BACKLOG'),
  ).filter(task => !task.scheduled_start && !task.scheduled_end)
    .sort((a, b) => {
      const dueA = a.due_at ? Date.parse(a.due_at) : Number.POSITIVE_INFINITY
      const dueB = b.due_at ? Date.parse(b.due_at) : Number.POSITIVE_INFINITY
      if (dueA !== dueB) {
        if (dueA === Number.POSITIVE_INFINITY) return 1
        if (dueB === Number.POSITIVE_INFINITY) return -1
        return dueA - dueB
      }
      const priority = (b.priority === 'HIGH' ? 3 : b.priority === 'MEDIUM' ? 2 : 1) - (a.priority === 'HIGH' ? 3 : a.priority === 'MEDIUM' ? 2 : 1)
      return priority || (b.estimated_minutes ?? options.defaultMinutes) - (a.estimated_minutes ?? options.defaultMinutes) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id)
    })

  for (const task of candidates) {
    if (children.has(task.id)) {
      unscheduled.push({ taskId: task.id, title: task.title, reason: 'This parent task has subtasks; schedule the subtasks individually.' })
      continue
    }
    const duration = task.estimated_minutes ?? options.defaultMinutes
    if (!Number.isInteger(duration) || duration < 1 || duration > 480) {
      unscheduled.push({ taskId: task.id, title: task.title, reason: 'Add a valid estimate or choose a shorter default duration.' })
      continue
    }
    const due = task.due_at ? Date.parse(task.due_at) : Number.POSITIVE_INFINITY
    if (Number.isFinite(due) && due <= now.getTime()) {
      unscheduled.push({ taskId: task.id, title: task.title, reason: 'Its due time has passed.' })
      continue
    }

    let placed = false
    for (let offset = 0; offset < options.horizonDays; offset++) {
      const day = new Date(startDate)
      day.setDate(day.getDate() + offset)
      if (!options.weekdays.includes(day.getDay())) continue
      let windowStart = atMinutes(day, startMinute).getTime()
      const windowEnd = atMinutes(day, endMinute).getTime()
      if (dateKey(day) === dateKey(now) && now.getTime() > windowStart) windowStart = now.getTime()
      if (windowEnd - windowStart < duration * 60_000) continue

      const blocks = busy.filter(block => block.start < windowEnd && block.end > windowStart).sort((a, b) => a.start - b.start || a.end - b.end)
      let cursor = windowStart
      let slot: number | null = null
      for (const block of blocks) {
        if (block.start > cursor && block.start - cursor >= duration * 60_000) {
          slot = cursor
          break
        }
        cursor = Math.max(cursor, block.end)
      }
      if (slot === null && windowEnd - cursor >= duration * 60_000) slot = cursor
      if (slot === null) continue

      const end = slot + duration * 60_000
      if (end > due) continue
      const proposal = {
        taskId: task.id,
        title: task.title,
        start: new Date(slot).toISOString(),
        end: new Date(end).toISOString(),
        minutes: duration,
        usesDefault: task.estimated_minutes == null,
      }
      proposals.push(proposal)
      busy.push({ start: slot, end, taskId: task.id })
      placed = true
      break
    }
    if (!placed) unscheduled.push({ taskId: task.id, title: task.title, reason: 'No available slot fits before its deadline in the selected work windows.' })
  }
  return { proposals, unscheduled }
}

export function validateScheduleWrite(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid schedule proposal.')
  const input = value as Record<string, unknown>
  const taskId = typeof input.taskId === 'string' ? input.taskId : ''
  const start = typeof input.start === 'string' ? input.start : ''
  const end = typeof input.end === 'string' ? input.end : ''
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  const startMs = Date.parse(start)
  const endMs = Date.parse(end)
  const duration = (endMs - startMs) / 60_000
  if (!uuid.test(taskId) || !Number.isFinite(startMs) || !Number.isFinite(endMs) ||
    new Date(startMs).toISOString() !== start || new Date(endMs).toISOString() !== end ||
    !Number.isInteger(duration) || duration < 1 || duration > 480) {
    throw new Error('Choose a valid task and time slot of up to eight hours.')
  }
  return { taskId, start, end, durationMinutes: duration }
}
