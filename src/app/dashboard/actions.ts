'use server'

import { revalidatePath } from 'next/cache'
import { createTask, listTasks, setTaskStatus, updateTask } from '@/lib/tasks'
import { validateAssistantTaskForCreate } from '@/lib/assistant'
import { validateScheduleWrite } from '@/lib/scheduling'
import type { RecurrenceRule, TaskPriority, TaskStatus } from '@/types/task'

type TaskInput = {
  title: string
  description?: string | null
  priority?: TaskPriority
  estimated_minutes?: number | null
  actual_minutes?: number | null
  due_at?: string | null
  scheduled_start?: string | null
  scheduled_end?: string | null
  project_id?: string | null
  parent_task_id?: string | null
  recurrence_rule?: RecurrenceRule | null
  recurrence_until?: string | null
}

export async function addTaskAction(input: TaskInput & { client_request_id: string }) {
  const task = await createTask(input)
  revalidatePath('/dashboard')
  return task
}

export async function createAssistantTaskAction(input: unknown) {
  const taskInput = validateAssistantTaskForCreate(input)
  const parent = taskInput.parent_task_id ? (await listTasks()).find(task => task.id === taskInput.parent_task_id) : null
  if (taskInput.parent_task_id && !parent) throw new Error('The parent task could not be found in your account.')
  const task = await createTask({ ...taskInput, project_id: parent?.project_id ?? null })
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/analytics')
  return task
}

export async function updateTaskAction(id: string, input: TaskInput & { priority: TaskPriority; estimated_minutes: number | null; actual_minutes: number | null; due_at: string | null; scheduled_start: string | null; scheduled_end: string | null }) {
  const task = await updateTask(id, input)
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/analytics')
  return task
}

export async function toggleTaskAction(id: string, currentStatus: TaskStatus) {
  const nextStatus: TaskStatus = currentStatus === 'COMPLETED' ? 'TODO' : 'COMPLETED'
  const task = await setTaskStatus(id, nextStatus)
  revalidatePath('/dashboard')
  return task
}

export async function scheduleTaskAction(input: unknown) {
  const proposal = validateScheduleWrite(input)
  const tasks = await listTasks()
  const task = tasks.find(item => item.id === proposal.taskId)
  if (!task) throw new Error('That task could not be found in your account.')
  if (!['TODO', 'IN_PROGRESS', 'BACKLOG'].includes(task.status)) throw new Error('Only open tasks can be scheduled.')
  if (task.scheduled_start || task.scheduled_end) throw new Error('This task already has a schedule. Refresh the planner.')
  if (task.estimated_minutes != null && task.estimated_minutes !== proposal.durationMinutes) throw new Error('The planned slot must match the task estimate.')
  if (task.due_at && Date.parse(proposal.end) > Date.parse(task.due_at)) throw new Error('The planned slot ends after the task deadline.')
  if (tasks.some(item => item.parent_task_id === task.id)) throw new Error('Schedule this task’s subtasks individually.')
  const overlaps = tasks.some(item => {
    if (item.id === task.id || item.status === 'CANCELLED' || !item.scheduled_start || !item.scheduled_end) return false
    const start = Date.parse(item.scheduled_start)
    const end = Date.parse(item.scheduled_end)
    return Number.isFinite(start) && Number.isFinite(end) && start < Date.parse(proposal.end) && end > Date.parse(proposal.start)
  })
  if (overlaps) throw new Error('Another task already occupies that time. Refresh the planner.')
  const updated = await updateTask(task.id, {
    title: task.title,
    priority: task.priority,
    estimated_minutes: task.estimated_minutes,
    actual_minutes: task.actual_minutes,
    due_at: task.due_at,
    scheduled_start: proposal.start,
    scheduled_end: proposal.end,
    project_id: task.project_id,
    parent_task_id: task.parent_task_id,
    recurrence_rule: task.recurrence_rule,
    recurrence_until: task.recurrence_until,
  })
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/schedule')
  return updated
}