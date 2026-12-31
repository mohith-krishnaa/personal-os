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
  const title = typeof input.title === 'string' ? input.title.trim() : ''
  if (!title) throw new Error('Checklist title is required.')
  if (title.length > 300) throw new Error('Checklist title must be 300 characters or fewer.')
  const { data: task, error: taskError } = await supabase.from('tasks').select('id').eq('id', taskId).eq('user_id', user.id).maybeSingle()
  if (taskError) throw taskError
  if (!task) throw new Error('Task not found.')
  const { data, error } = await supabase.from('checklists').insert({ task_id: task.id, user_id: user.id, title, completed: false, order_index: 0 }).select().single()
  if (error) throw error
  return data as ChecklistItem
}

export async function updateChecklist(id: string, input: { title?: string; completed?: boolean }): Promise<ChecklistItem> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const update: { title?: string; completed?: boolean } = {}
  if (input.title !== undefined) {
    const title = input.title.trim()
    if (!title) throw new Error('Checklist title is required.')
    if (title.length > 300) throw new Error('Checklist title must be 300 characters or fewer.')
    update.title = title
  }
  if (input.completed !== undefined) update.completed = Boolean(input.completed)
  const { data, error } = await supabase.from('checklists').update(update).eq('id', id).eq('user_id', user.id).select().single()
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