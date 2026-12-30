import { createClient } from '@/lib/supabase/server'
import type { Subtask, CreateSubtaskInput } from '@/types/subtask'

export async function listSubtasks(taskId?: string): Promise<Subtask[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  let query = supabase.from('subtasks').select('*').eq('user_id', user.id).order('order_index', { ascending: true })
  if (taskId) query = query.eq('task_id', taskId)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as Subtask[]
}

export async function createSubtask(input: CreateSubtaskInput): Promise<Subtask> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { data, error } = await supabase.from('subtasks').insert({ user_id: user.id, task_id: input.task_id, title: input.title, completed: false, order_index: 0 }).select().single()
  if (error) throw error
  return data as Subtask
}

export async function updateSubtask(id: string, input: { title?: string; completed?: boolean }): Promise<Subtask> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { data, error } = await supabase.from('subtasks').update(input).eq('id', id).eq('user_id', user.id).select().single()
  if (error) throw error
  return data as Subtask
}

export async function deleteSubtask(id: string): Promise<void> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { error } = await supabase.from('subtasks').delete().eq('id', id).eq('user_id', user.id)
  if (error) throw error
}