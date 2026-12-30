'use server'

import { revalidatePath } from 'next/cache'
import { updateTask } from '@/lib/tasks'

export async function acceptRescheduleSuggestion(formData: FormData) {
  const taskId = String(formData.get('task_id') ?? '')
  const newDueAt = String(formData.get('new_due_at') ?? '')
  if (!taskId || !newDueAt) throw new Error('Task id and new due date are required.')

  const supabase = await (await import('@/lib/supabase/server')).createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  const { data: task } = await supabase
    .from('tasks')
    .select('*')
    .eq('id', taskId)
    .eq('user_id', user.id)
    .single()
  if (!task) throw new Error('Task not found')

  await updateTask(taskId, {
    title: task.title,
    priority: task.priority,
    estimated_minutes: task.estimated_minutes,
    due_at: newDueAt,
    scheduled_start: task.scheduled_start,
    scheduled_end: task.scheduled_end,
    project_id: task.project_id,
    recurrence_rule: task.recurrence_rule,
    recurrence_until: task.recurrence_until,
  })

  revalidatePath('/dashboard/adaptive')
  revalidatePath('/dashboard')
}