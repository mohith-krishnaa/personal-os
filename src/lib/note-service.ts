import { createClient } from '@/lib/supabase/server'
import type { Note, CreateNoteInput } from '@/types/note'

export async function listNotes(): Promise<Note[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { data, error } = await supabase.from('notes').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Note[]
}

export async function createNote(input: CreateNoteInput): Promise<Note> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { data, error } = await supabase.from('notes').insert({ user_id: user.id, title: input.title, content: input.content, is_public: input.is_public ?? false, tags: input.tags ?? [] }).select().single()
  if (error) throw error
  return data as Note
}

export async function updateNote(id: string, input: { title?: string; content?: string; is_public?: boolean; tags?: string[] }): Promise<Note> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { data, error } = await supabase.from('notes').update(input).eq('id', id).eq('user_id', user.id).select().single()
  if (error) throw error
  return data as Note
}

export async function deleteNote(id: string): Promise<void> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { error } = await supabase.from('notes').delete().eq('id', id).eq('user_id', user.id)
  if (error) throw error
}