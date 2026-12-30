import { createClient } from '@/lib/supabase/server'
import type { ChecklistItem, CreateChecklistInput } from '@/types/checklist'

export async function listChecklists(taskId: string): Promise<ChecklistItem[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { data, error } = await supabase.from('checklists').select('*').eq('task_id', taskId).eq('user_id', user.id).order('order_index', { ascending: true })
  if (error) throw error
  return (data ?? []) as ChecklistItem[]
}

export async function createChecklist(input: CreateChecklistInput, taskId: string): Promise<ChecklistItem> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { data, error } = await supabase.from('checklists').insert({ task_id: taskId, user_id: user.id, title: input.title, completed: false, order_index: 0 }).select().single()
  if (error) throw error
  return data as ChecklistItem
}

export async function updateChecklist(id: string, input: { title?: string; completed?: boolean }): Promise<ChecklistItem> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { data, error } = await supabase.from('checklists').update(input).eq('id', id).eq('user_id', user.id).select().single()
  if (error) throw error
  return data as ChecklistItem
}

export async function deleteChecklist(id: string): Promise<void> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { error } = await supabase.from('checklists').delete().eq('id', id).eq('user_id', user.id)
  if (error) throw error
}