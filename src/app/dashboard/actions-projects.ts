'use server'

import { revalidatePath } from 'next/cache'
import { createProject as createProjectService, updateProject as updateProjectService, deleteProject as deleteProjectService, listProjects as listProjectsService } from '@/lib/project-service'
import type { Project } from '@/types/project'

export async function listProjectsAction(): Promise<{ id: string; title: string }[]> {
  const projects = await listProjectsService()
  return projects.map(p => ({ id: p.id, title: p.title }))
}

export async function createProjectAction(formData: FormData) {
  const title = String(formData.get('title') ?? '').trim()
  const color = String(formData.get('color') ?? '#3b82f6')
  if (!title) throw new Error('Project title is required.')
  await createProjectService({ title, color })
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/projects')
}

export async function updateProjectAction(formData: FormData) {
  const id = String(formData.get('id') ?? '')
  const title = String(formData.get('title') ?? '').trim()
  const color = String(formData.get('color') ?? '#3b82f6')
  if (!id || !title) throw new Error('Project id and title are required.')
  await updateProjectService(id, { title, color })
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/projects')
}

export async function deleteProjectAction(formData: FormData) {
  const id = String(formData.get('id') ?? '')
  if (!id) throw new Error('Project id is required.')
  await deleteProjectService(id)
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/projects')
}

export async function listProjectsForSelect(): Promise<Project[]> {
  return listProjectsService()
}