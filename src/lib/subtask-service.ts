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
  const title = typeof input.title === 'string' ? input.title.trim() : ''
  if (!title) throw new Error('Subtask title is required.')
  if (title.length > 300) throw new Error('Subtask title must be 300 characters or fewer.')
  if (input.task_id) {
    const { data: task, error: taskError } = await supabase.from('tasks').select('id').eq('id', input.task_id).eq('user_id', user.id).maybeSingle()
    if (taskError) throw taskError
    if (!task) throw new Error('Task not found.')
  }
  const { data, error } = await supabase.from('subtasks').insert({ user_id: user.id, task_id: input.task_id ?? null, title, completed: false, order_index: 0 }).select().single()
  if (error) throw error
  return data as Subtask
}

export async function updateSubtask(id: string, input: { title?: string; completed?: boolean }): Promise<Subtask> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const update: { title?: string; completed?: boolean } = {}
  if (input.title !== undefined) {
    const title = input.title.trim()
    if (!title) throw new Error('Subtask title is required.')
    if (title.length > 300) throw new Error('Subtask title must be 300 characters or fewer.')
    update.title = title
  }
  if (input.completed !== undefined) update.completed = Boolean(input.completed)
  const { data, error } = await supabase.from('subtasks').update(update).eq('id', id).eq('user_id', user.id).select().single()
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