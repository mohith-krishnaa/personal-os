'use server'

import { revalidatePath } from 'next/cache'
import { createTag as createTagService, updateTag as updateTagService, deleteTag as deleteTagService, listTags as listTagsService } from '@/lib/tag-service'
import type { Tag } from '@/types/tag'

export async function listTagsAction(): Promise<Tag[]> {
  return listTagsService()
}

export async function createTagAction(formData: FormData) {
  const name = String(formData.get('name') ?? '').trim()
  const color = String(formData.get('color') ?? '#6b7280')
  if (!name) throw new Error('Tag name is required.')
  await createTagService({ name, color })
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/tags')
}

export async function updateTagAction(formData: FormData) {
  const id = String(formData.get('id') ?? '')
  const name = String(formData.get('name') ?? '').trim()
  const color = String(formData.get('color') ?? '#6b7280')
  if (!id || !name) throw new Error('Tag id and name are required.')
  await updateTagService(id, { name, color })
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/tags')
}

export async function deleteTagAction(formData: FormData) {
  const id = String(formData.get('id') ?? '')
  if (!id) throw new Error('Tag id is required.')
  await deleteTagService(id)
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/tags')
}