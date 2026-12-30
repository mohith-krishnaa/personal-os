import { createClient } from '@/lib/supabase/server'
import type { Task } from '@/types/task'
import type {
  WorkloadPrediction,
  OverloadRisk,
  AdaptiveSuggestion,
  ProductivityPattern,
} from '@/types/adaptive'

const DEFAULT_CAPACITY_MINUTES = 480 // 8 hours per day

export async function getTaskHistory(userId: string): Promise<Task[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as Task[]
}

export function calculateActualVsEstimated(tasks: Task[]): {
  totalEstimated: number
  totalActual: number
  tasksWithActual: number
  avgAccuracy: number
} {
  const withActual = tasks.filter(t => t.actual_minutes != null && t.estimated_minutes != null)
  const totalEstimated = withActual.reduce((sum, t) => sum + (t.estimated_minutes ?? 0), 0)
  const totalActual = withActual.reduce((sum, t) => sum + (t.actual_minutes ?? 0), 0)
  const avgAccuracy = withActual.length
    ? Math.round((withActual.reduce((sum, t) => {
        const est = t.estimated_minutes ?? 0
        const act = t.actual_minutes ?? 0
        return sum + (est > 0 ? Math.min(100, Math.max(0, 100 - Math.abs(est - act) / est * 100)) : 50)
      }, 0) / withActual.length))
    : 0
  return { totalEstimated, totalActual, tasksWithActual: withActual.length, avgAccuracy }
}

export function predictWorkload(tasks: Task[], daysAhead: number = 7): WorkloadPrediction[] {
  const now = new Date()
  const predictions: WorkloadPrediction[] = []

  // Group completed tasks by day to learn daily completion capacity
  const completedByDay = new Map<string, number>()
  for (const t of tasks) {
    if (t.status === 'COMPLETED' && t.completed_at) {
      const day = new Date(t.completed_at).toISOString().slice(0, 10)
      const mins = t.actual_minutes ?? t.estimated_minutes ?? 30
      completedByDay.set(day, (completedByDay.get(day) ?? 0) + mins)
    }
  }

  const dailyValues = Array.from(completedByDay.values())
  const avgDailyLoad = dailyValues.length
    ? dailyValues.reduce((sum, v) => sum + v, 0) / dailyValues.length
    : 0

  for (let i = 0; i < daysAhead; i++) {
    const date = new Date(now)
    date.setDate(date.getDate() + i)
    const dateStr = date.toISOString().slice(0, 10)

    // Count pending tasks due on this date
    const dueToday = tasks.filter(t =>
      t.status !== 'COMPLETED' && t.due_at && new Date(t.due_at).toISOString().slice(0, 10) === dateStr
    )
    const taskLoad = dueToday.reduce((sum, t) => sum + (t.estimated_minutes ?? 30), 0)

    predictions.push({
      date: dateStr,
      predicted_minutes: Math.round(taskLoad || avgDailyLoad),
      confidence: dailyValues.length > 5 ? 0.8 : 0.5,
      task_count: dueToday.length,
    })
  }

  return predictions
}

export function detectOverloadRisks(
  tasks: Task[],
  predictions: WorkloadPrediction[],
  capacityMinutes: number = DEFAULT_CAPACITY_MINUTES,
): OverloadRisk[] {
  const risks: OverloadRisk[] = []

  for (const pred of predictions) {
    if (pred.predicted_minutes > capacityMinutes * 1.2) {
      risks.push({
        date: pred.date,
        risk_level: 'high',
        reason: `Predicted load (${pred.predicted_minutes} min) exceeds daily capacity (${capacityMinutes} min)`,
        estimated_load_minutes: pred.predicted_minutes,
        capacity_minutes: capacityMinutes,
      })
    } else if (pred.predicted_minutes > capacityMinutes * 0.8) {
      risks.push({
        date: pred.date,
        risk_level: 'medium',
        reason: `Predicted load (${pred.predicted_minutes} min) approaches daily capacity (${capacityMinutes} min)`,
        estimated_load_minutes: pred.predicted_minutes,
        capacity_minutes: capacityMinutes,
      })
    }
  }

  // Detect overdue tasks
  const now = new Date()
  const overdue = tasks.filter(t =>
    t.status !== 'COMPLETED' && t.due_at && new Date(t.due_at) < now
  )
  if (overdue.length > 0) {
    const overdueLoad = overdue.reduce((sum, t) => sum + (t.estimated_minutes ?? 30), 0)
    risks.push({
      date: now.toISOString().slice(0, 10),
      risk_level: 'high',
      reason: `${overdue.length} overdue task(s) with ${overdueLoad} min of estimated work`,
      estimated_load_minutes: overdueLoad,
      capacity_minutes: capacityMinutes,
    })
  }

  return risks.sort((a, b) => {
    const order = { high: 3, medium: 2, low: 1 }
    return order[b.risk_level] - order[a.risk_level]
  })
}

export function generateAdaptiveSuggestions(
  tasks: Task[],
  risks: OverloadRisk[],
): AdaptiveSuggestion[] {
  const suggestions: AdaptiveSuggestion[] = []
  const now = new Date()

  // For high overload risk days, suggest rescheduling some tasks
  for (const risk of risks.filter(r => r.risk_level === 'high')) {
    const date = new Date(risk.date)
    const dueOnDate = tasks.filter(t =>
      t.status !== 'COMPLETED' && t.due_at &&
      new Date(t.due_at).toISOString().slice(0, 10) === risk.date
    ).sort((a, b) => (b.priority === 'HIGH' ? 1 : 0) - (a.priority === 'HIGH' ? 1 : 0))

    const excessMinutes = risk.estimated_load_minutes - risk.capacity_minutes
    let minutesToMove = excessMinutes

    for (const task of dueOnDate) {
      if (minutesToMove <= 0) break
      if (task.priority === 'LOW' || task.priority === 'MEDIUM') {
        const taskMins = task.estimated_minutes ?? 30
        const nextDay = new Date(date)
        nextDay.setDate(nextDay.getDate() + 1)
        suggestions.push({
          id: `suggest-${task.id}-${risk.date}`,
          type: 'reschedule',
          task_id: task.id,
          title: task.title,
          reason: `Overload on ${risk.date}: move ${taskMins} min task to ${nextDay.toISOString().slice(0, 10)}`,
          suggested_due_at: nextDay.toISOString(),
          created_at: new Date().toISOString(),
        })
        minutesToMove -= taskMins
      }
    }
  }

  // Detect tasks that are consistently not being completed (procrastination)
  const staleTasks = tasks.filter(t =>
    t.status !== 'COMPLETED' && t.due_at &&
    new Date(t.due_at) < now &&
    (t.priority === 'LOW' || t.priority === 'MEDIUM')
  )
  for (const task of staleTasks.slice(0, 3)) {
    suggestions.push({
      id: `suggest-breakdown-${task.id}`,
      type: 'break_down',
      task_id: task.id,
      title: task.title,
      reason: 'Task is overdue and may be too large — consider breaking into smaller subtasks',
      suggested_due_at: null,
      created_at: new Date().toISOString(),
    })
  }

  return suggestions
}

export function calculateProductivityPatterns(tasks: Task[]): ProductivityPattern[] {
  const patterns = new Map<string, ProductivityPattern>()

  for (const t of tasks) {
    if (!t.completed_at) continue
    const date = new Date(t.completed_at)
    const key = `${date.getUTCDay()}-${date.getUTCHours()}`
    const existing = patterns.get(key)
    const mins = t.actual_minutes ?? t.estimated_minutes ?? 30

    if (existing) {
      existing.task_count += 1
      existing.completion_rate = Math.round(
        (existing.completion_rate * (existing.task_count - 1) + 100) / existing.task_count
      )
      existing.avg_duration_minutes = Math.round(
        (existing.avg_duration_minutes * (existing.task_count - 1) + mins) / existing.task_count
      )
    } else {
      patterns.set(key, {
        hour_of_day: date.getUTCHours(),
        day_of_week: date.getUTCDay(),
        completion_rate: 100,
        avg_duration_minutes: mins,
        task_count: 1,
      })
    }
  }

  return Array.from(patterns.values()).sort((a, b) => b.completion_rate - a.completion_rate)
}

export async function getAdaptiveInsights(userId: string): Promise<{
  accuracy: { totalEstimated: number; totalActual: number; tasksWithActual: number; avgAccuracy: number }
  predictions: WorkloadPrediction[]
  risks: OverloadRisk[]
  suggestions: AdaptiveSuggestion[]
  patterns: ProductivityPattern[]
}> {
  const tasks = await getTaskHistory(userId)
  const accuracy = calculateActualVsEstimated(tasks)
  const predictions = predictWorkload(tasks)
  const risks = detectOverloadRisks(tasks, predictions)
  const suggestions = generateAdaptiveSuggestions(tasks, risks)
  const patterns = calculateProductivityPatterns(tasks)

  return { accuracy, predictions, risks, suggestions, patterns }
}