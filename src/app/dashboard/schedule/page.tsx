import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { listTasks } from '@/lib/tasks'
import SchedulePlanner from './schedule-planner'

export const dynamic = 'force-dynamic'

export default async function SchedulePage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) redirect('/login')
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const tasks = await listTasks()
  return <main style={{ maxWidth: 1000, margin: '0 auto', padding: '40px 20px', color: '#f4f4f5' }}>
    <header style={{ marginBottom: 22 }}><Link href="/dashboard" style={{ color: '#8b949e', textDecoration: 'none' }}>← Dashboard</Link><div style={{ color: '#8b949e', fontSize: 13, letterSpacing: 1, marginTop: 12 }}>PERSONAL OS · SCHEDULING</div><h1 style={{ margin: '8px 0 4px', fontSize: 34 }}>Adaptive Scheduling</h1><p style={{ color: '#8b949e', margin: 0 }}>Make a draft plan around the work hours you choose.</p></header>
    <SchedulePlanner tasks={tasks.map(({ id, title, status, priority, due_at, scheduled_start, scheduled_end, estimated_minutes, created_at, parent_task_id }) => ({ id, title, status, priority, due_at, scheduled_start, scheduled_end, estimated_minutes, created_at, parent_task_id }))} />
  </main>
}
