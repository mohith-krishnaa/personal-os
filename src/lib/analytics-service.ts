import { createClient } from '@/lib/supabase/server'
import type { Task } from '@/types/task'
import type { Goal } from '@/types/progress'

export type TaskStats = {
  total: number
  completed: number
  overdue: number
  pending: number
  completionRate: number
}

export type TimeStats = {
  estimatedMinutes: number
  actualMinutes: number
  tasksWithActual: number
}

export type ProjectStats = {
  id: string
  title: string
  color: string
  taskCount: number
  completedCount: number
}

export type ActivitySummary = {
  eventType: string
  count: number
}

export type Analytics = {
  taskStats: TaskStats
  timeStats: TimeStats
  projectStats: ProjectStats[]
  activitySummary: ActivitySummary[]
}

export async function getAnalytics(): Promise<Analytics> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  const [tasksResult, projectsResult, activityResult] = await Promise.all([
    supabase.from('tasks').select('*').eq('user_id', user.id),
    supabase.from('projects').select('*').eq('user_id', user.id),
    supabase.from('activity_events').select('event_type, created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(200),
  ])

  if (tasksResult.error) throw tasksResult.error
  if (projectsResult.error) throw projectsResult.error
  if (activityResult.error) throw activityResult.error

  const tasks = (tasksResult.data ?? []) as Task[]
  const projects = (projectsResult.data ?? []) as { id: string; title: string; color: string }[]
  const activities = (activityResult.data ?? []) as { event_type: string; created_at: string }[]

  const now = new Date()
  const completed = tasks.filter(t => t.status === 'COMPLETED')
  const overdue = tasks.filter(t => t.status !== 'COMPLETED' && t.due_at && new Date(t.due_at) < now)
  const pending = tasks.filter(t => t.status !== 'COMPLETED')

  const taskStats: TaskStats = {
    total: tasks.length,
    completed: completed.length,
    overdue: overdue.length,
    pending: pending.length,
    completionRate: tasks.length ? Math.round(completed.length / tasks.length * 100) : 0,
  }

  const estimatedMinutes = tasks.reduce((sum, t) => sum + (t.estimated_minutes ?? 0), 0)
  const actualMinutes = tasks.reduce((sum, t) => sum + (t.actual_minutes ?? 0), 0)
  const tasksWithActual = tasks.filter(t => t.actual_minutes != null && t.actual_minutes > 0).length

  const timeStats: TimeStats = {
    estimatedMinutes,
    actualMinutes,
    tasksWithActual,
  }

  const projectStats: ProjectStats[] = projects.map(p => {
    const projectTasks = tasks.filter(t => t.project_id === p.id)
    const projectCompleted = projectTasks.filter(t => t.status === 'COMPLETED').length
    return {
      id: p.id,
      title: p.title,
      color: p.color,
      taskCount: projectTasks.length,
      completedCount: projectCompleted,
    }
  }).sort((a, b) => b.taskCount - a.taskCount)

  const activitySummary: ActivitySummary[] = []
  const counts = new Map<string, number>()
  for (const a of activities) {
    counts.set(a.event_type, (counts.get(a.event_type) ?? 0) + 1)
  }
  for (const [eventType, count] of counts.entries()) {
    activitySummary.push({ eventType, count })
  }
  activitySummary.sort((a, b) => b.count - a.count)

  return { taskStats, timeStats, projectStats, activitySummary }
}