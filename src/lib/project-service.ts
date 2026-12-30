import { createClient } from '@/lib/supabase/server'
import type { Project, CreateProjectInput } from '@/types/project'

export async function listProjects(): Promise<Project[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { data, error } = await supabase.from('projects').select('*').order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Project[]
}

export async function createProject(input: CreateProjectInput): Promise<Project> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { data, error } = await supabase.from('projects').insert({ user_id: user.id, title: input.title, color: input.color ?? '#3b82f6' }).select().single()
  if (error) throw error
  return data as Project
}

export async function updateProject(id: string, input: { title: string; color?: string }): Promise<Project> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { data, error } = await supabase.from('projects').update({ title: input.title, color: input.color }).eq('id', id).eq('user_id', user.id).select().single()
  if (error) throw error
  return data as Project
}

export async function deleteProject(id: string): Promise<void> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { error } = await supabase.from('projects').delete().eq('id', id).eq('user_id', user.id)
  if (error) throw error
}