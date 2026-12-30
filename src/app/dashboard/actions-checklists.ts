'use server'

import { revalidatePath } from 'next/cache'
import { createChecklist as createChecklistService, updateChecklist as updateChecklistService, deleteChecklist as deleteChecklistService, listChecklists as listChecklistsService } from '@/lib/checklist-service'
import type { ChecklistItem } from '@/types/checklist'

export async function listChecklistsAction(taskId: string): Promise<ChecklistItem[]> {
  return listChecklistsService(taskId)
}

export async function createChecklistAction(formData: FormData) {
  const title = String(formData.get('title') ?? '').trim()
  const taskId = String(formData.get('task_id') ?? '')
  if (!title || !taskId) throw new Error('Checklist title and task id are required.')
  await createChecklistService({ title }, taskId)
  revalidatePath('/dashboard')
}

export async function updateChecklistAction(formData: FormData) {
  const id = String(formData.get('id') ?? '')
  const title = String(formData.get('title') ?? '').trim()
  const completed = formData.get('completed') === 'true'
  if (!id) throw new Error('Checklist id is required.')
  await updateChecklistService(id, { title: title || undefined, completed })
  revalidatePath('/dashboard')
}

export async function deleteChecklistAction(formData: FormData) {
  const id = String(formData.get('id') ?? '')
  if (!id) throw new Error('Checklist id is required.')
  await deleteChecklistService(id)
  revalidatePath('/dashboard')
}