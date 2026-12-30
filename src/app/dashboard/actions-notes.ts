'use server'

import { revalidatePath } from 'next/cache'
import { createNote as createNoteService, updateNote as updateNoteService, deleteNote as deleteNoteService, listNotes as listNotesService } from '@/lib/note-service'
import type { Note } from '@/types/note'

export async function listNotesAction(): Promise<Note[]> {
  return listNotesService()
}

export async function createNoteAction(formData: FormData) {
  const title = String(formData.get('title') ?? '').trim() || undefined
  const content = String(formData.get('content') ?? '')
  const is_public = formData.get('is_public') === 'true'
  const tagsInput = String(formData.get('tags') ?? '')
  const tags = tagsInput ? tagsInput.split(',').map(t => t.trim()).filter(Boolean) : []
  if (!content.trim()) throw new Error('Note content is required.')
  await createNoteService({ title, content, is_public, tags })
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/notes')
}

export async function updateNoteAction(formData: FormData) {
  const id = String(formData.get('id') ?? '')
  const title = String(formData.get('title') ?? '').trim() || undefined
  const content = String(formData.get('content') ?? '')
  const is_public = formData.get('is_public') === 'true'
  const tagsInput = String(formData.get('tags') ?? '')
  const tags = tagsInput ? tagsInput.split(',').map(t => t.trim()).filter(Boolean) : []
  if (!id || !content.trim()) throw new Error('Note id and content are required.')
  await updateNoteService(id, { title, content, is_public, tags })
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/notes')
}

export async function deleteNoteAction(formData: FormData) {
  const id = String(formData.get('id') ?? '')
  if (!id) throw new Error('Note id is required.')
  await deleteNoteService(id)
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/notes')
}