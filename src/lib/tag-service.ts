import { createClient } from '@/lib/supabase/server'
import type { Tag, CreateTagInput } from '@/types/tag'

export async function listTags(): Promise<Tag[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { data, error } = await supabase.from('tags').select('*').eq('user_id', user.id).order('name', { ascending: true })
  if (error) throw error
  return (data ?? []) as Tag[]
}

export async function createTag(input: CreateTagInput): Promise<Tag> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { data, error } = await supabase.from('tags').insert({ user_id: user.id, name: input.name, color: input.color ?? '#6b7280' }).select().single()
  if (error) throw error
  return data as Tag
}

export async function updateTag(id: string, input: { name?: string; color?: string }): Promise<Tag> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { data, error } = await supabase.from('tags').update(input).eq('id', id).eq('user_id', user.id).select().single()
  if (error) throw error
  return data as Tag
}

export async function deleteTag(id: string): Promise<void> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { error } = await supabase.from('tags').delete().eq('id', id).eq('user_id', user.id)
  if (error) throw error
}