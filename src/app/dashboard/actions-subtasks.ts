'use server'

import { revalidatePath } from 'next/cache'
import { createSubtask as createSubtaskService, updateSubtask as updateSubtaskService, deleteSubtask as deleteSubtaskService, listSubtasks as listSubtasksService } from '@/lib/subtask-service'
import type { Subtask } from '@/types/subtask'

export async function listSubtasksAction(taskId?: string): Promise<Subtask[]> {
  return listSubtasksService(taskId)
}

export async function createSubtaskAction(formData: FormData) {
  const title = String(formData.get('title') ?? '').trim()
  const taskId = String(formData.get('task_id') ?? '') || undefined
  if (!title) throw new Error('Subtask title is required.')
  await createSubtaskService({ title, task_id: taskId })
  revalidatePath('/dashboard')
}

export async function updateSubtaskAction(formData: FormData) {
  const id = String(formData.get('id') ?? '')
  const title = String(formData.get('title') ?? '').trim()
  const completed = formData.get('completed') === 'true'
  if (!id) throw new Error('Subtask id is required.')
  await updateSubtaskService(id, { title: title || undefined, completed })
  revalidatePath('/dashboard')
}

export async function deleteSubtaskAction(formData: FormData) {
  const id = String(formData.get('id') ?? '')
  if (!id) throw new Error('Subtask id is required.')
  await deleteSubtaskService(id)
  revalidatePath('/dashboard')
}