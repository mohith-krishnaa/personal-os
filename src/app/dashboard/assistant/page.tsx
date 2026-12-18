import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { listTasks } from '@/lib/tasks'
import AssistantPanel from './assistant-panel'

export const dynamic = 'force-dynamic'

export default async function AssistantPage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) redirect('/login')
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const tasks = await listTasks()
  return <main style={{ maxWidth: 900, margin: '0 auto', padding: '40px 20px', color: '#f4f4f5' }}>
    <header style={{ marginBottom: 22 }}><Link href="/dashboard" style={{ color: '#8b949e', textDecoration: 'none' }}>← Dashboard</Link><div style={{ color: '#8b949e', fontSize: 13, letterSpacing: 1, marginTop: 12 }}>PERSONAL OS · LOCAL MODEL</div><h1 style={{ margin: '8px 0 4px', fontSize: 34 }}>AI Assistant</h1><p style={{ color: '#8b949e', margin: 0 }}>Use your own local model to plan and review tasks.</p></header>
    <AssistantPanel tasks={tasks.map(({ id, title, status, priority, due_at, estimated_minutes }) => ({ id, title, status, priority, due_at, estimated_minutes }))} />
  </main>
}
