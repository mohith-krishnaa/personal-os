import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { Project } from '@/types/project'
import {
  createProjectAction,
  deleteProjectAction,
  listProjectsForSelect,
} from '../actions-projects'

export const dynamic = 'force-dynamic'

export default async function ProjectsPage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) redirect('/login')
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const projects = await listProjectsForSelect()

  return (
    <main style={{ maxWidth: 1100, margin: '0 auto', padding: '40px 20px' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', gap: 20, alignItems: 'center', marginBottom: 28 }}>
        <div>
          <div style={{ color: '#8b949e', fontSize: 13, letterSpacing: 1 }}>PERSONAL OS</div>
          <h1 style={{ margin: '8px 0 4px', fontSize: 34 }}>Projects</h1>
          <p style={{ color: '#8b949e', margin: 0 }}>Organize your tasks into projects.</p>
        </div>
        <a href="/dashboard" style={{ background: '#f4f4f5', color: '#090a0c', borderRadius: 10, padding: '10px 14px', fontWeight: 700, textDecoration: 'none' }}>← Back to dashboard</a>
      </header>

      <section style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 22, marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
          <h2 style={{ margin: 0 }}>Projects</h2>
        </div>
        {projects.length === 0 ? (
          <p style={{ color: '#8b949e' }}>No projects yet. Create your first project below.</p>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {projects.map((project: Project) => (
              <div key={project.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: '1px solid #24282f' }}>
                <div style={{ width: 14, height: 14, borderRadius: 4, background: project.color, border: '1px solid rgba(255,255,255,0.3)' }} />
                <span style={{ flex: 1, color: '#f4f4f5' }}>{project.title}</span>
                <form action={deleteProjectAction} method="POST" style={{ margin: 0 }}>
                  <input name="id" value={project.id} />
                  <button type="submit" style={{ background: 'transparent', color: '#ff7b72', border: '1px solid #ff7b72', borderRadius: 8, padding: '6px 10px', fontSize: 13, cursor: 'pointer' }}>Delete</button>
                </form>
              </div>
            ))}
          </div>
        )}
      </section>

      <section style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 22 }}>
        <h2 style={{ margin: '0 0 14px 0' }}>Create project</h2>
        <form action={createProjectAction} method="POST" style={{ display: 'grid', gap: 10 }}>
          <input name="title" placeholder="Project name (e.g. Health, Work, Learning)" required aria-label="Project title" style={{ background: '#0b0d10', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 9, padding: 10 }} />
          <input name="color" type="color" defaultValue="#3b82f6" aria-label="Project color" style={{ background: 'none', border: '1px solid #303640', borderRadius: 9, padding: 10, width: 44, height: 42, cursor: 'pointer' }} />
          <button type="submit" style={{ background: '#f4f4f5', color: '#090a0c', border: 0, borderRadius: 9, padding: '10px 14px', fontWeight: 700 }}>Create project</button>
        </form>
      </section>
    </main>
  )
}