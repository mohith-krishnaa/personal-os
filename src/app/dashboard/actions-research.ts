'use server'

import { revalidatePath } from 'next/cache'
import { createResearchSession as createSessionService, deleteResearchSession as deleteSessionService } from '@/lib/research-service'

export async function createResearchSessionAction(formData: FormData) {
  const title = String(formData.get('title') ?? '').trim()
  const query = String(formData.get('query') ?? '').trim()
  if (!title || !query) throw new Error('Title and query are required.')
  await createSessionService({ title, query })
  revalidatePath('/dashboard/research')
}

export async function deleteResearchSessionAction(formData: FormData) {
  const id = String(formData.get('id') ?? '')
  if (!id) throw new Error('Session id is required.')
  await deleteSessionService(id)
  revalidatePath('/dashboard/research')
}