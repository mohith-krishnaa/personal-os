'use server'

import { revalidatePath } from 'next/cache'
import { createTask, listTasks, setTaskStatus, updateTask } from '@/lib/tasks'
import { validateAssistantTaskForCreate } from '@/lib/assistant'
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
