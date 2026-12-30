import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getAnalytics } from '@/lib/analytics-service'
import type { Analytics } from '@/lib/analytics-service'

export const dynamic = 'force-dynamic'

export default async function AnalyticsPage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) redirect('/login')
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const analytics: Analytics = await getAnalytics()
  const { taskStats, timeStats, projectStats, activitySummary } = analytics

  return (
    <main style={{ maxWidth: 1100, margin: '0 auto', padding: '40px 20px' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', gap: 20, alignItems: 'center', marginBottom: 28 }}>
        <div>
          <div style={{ color: '#8b949e', fontSize: 13, letterSpacing: 1 }}>PERSONAL OS</div>
          <h1 style={{ margin: '8px 0 4px', fontSize: 34 }}>Analytics</h1>
          <p style={{ color: '#8b949e', margin: 0 }}>Review your productivity trends and time usage.</p>
        </div>
        <a href="/dashboard" style={{ background: '#f4f4f5', color: '#090a0c', borderRadius: 10, padding: '10px 14px', fontWeight: 700, textDecoration: 'none' }}>← Back to dashboard</a>
      </header>

      {/* Top stat cards */}
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14, marginBottom: 24 }}>
        <div style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 18 }}>
          <div style={{ color: '#8b949e', fontSize: 12, marginBottom: 6 }}>Total tasks</div>
          <div style={{ fontSize: 32, fontWeight: 700, color: '#f4f4f5' }}>{taskStats.total}</div>
        </div>
        <div style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 18 }}>
          <div style={{ color: '#8b949e', fontSize: 12, marginBottom: 6 }}>Completed</div>
          <div style={{ fontSize: 32, fontWeight: 700, color: '#3fb950' }}>{taskStats.completed}</div>
        </div>
        <div style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 18 }}>
          <div style={{ color: '#8b949e', fontSize: 12, marginBottom: 6 }}>Overdue</div>
          <div style={{ fontSize: 32, fontWeight: 700, color: '#ff7b72' }}>{taskStats.overdue}</div>
        </div>
        <div style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 18 }}>
          <div style={{ color: '#8b949e', fontSize: 12, marginBottom: 6 }}>Completion rate</div>
          <div style={{ fontSize: 32, fontWeight: 700, color: '#d2a8ff' }}>{taskStats.completionRate}%</div>
        </div>
      </section>

      {/* Time tracking */}
      <section style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 22, marginBottom: 24 }}>
        <h2 style={{ margin: '0 0 14px 0' }}>Time tracking</h2>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <div style={{ border: '1px solid #24282f', borderRadius: 12, background: '#0d1014', padding: 16 }}>
            <div style={{ color: '#8b949e', fontSize: 12, marginBottom: 6 }}>Estimated minutes</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: '#f4f4f5' }}>{timeStats.estimatedMinutes} min</div>
          </div>
          <div style={{ border: '1px solid #24282f', borderRadius: 12, background: '#0d1014', padding: 16 }}>
            <div style={{ color: '#8b949e', fontSize: 12, marginBottom: 6 }}>Actual minutes</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: '#3fb950' }}>{timeStats.actualMinutes} min</div>
          </div>
        </div>
        <div style={{ marginTop: 14, color: '#8b949e', fontSize: 13 }}>
          {timeStats.tasksWithActual > 0
            ? `${timeStats.tasksWithActual} task(s) have actual time logged.`
            : 'No actual time logged yet. Track actual minutes in the task editor.'}
        </div>
      </section>

      {/* Projects breakdown */}
      <section style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 22, marginBottom: 24 }}>
        <h2 style={{ margin: '0 0 14px 0' }}>By project</h2>
        {projectStats.length === 0 ? (
          <p style={{ color: '#8b949e' }}>No projects yet. Create projects to see task distribution.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {projectStats.map((p) => {
              const rate = p.taskCount ? Math.round(p.completedCount / p.taskCount * 100) : 0
              return (
                <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid #24282f' }}>
                  <div style={{ width: 12, height: 12, borderRadius: 3, background: p.color }} />
                  <span style={{ flex: 1, color: '#f4f4f5' }}>{p.title}</span>
                  <div style={{ display: 'flex', gap: 12, width: 160, fontSize: 13, color: '#c9d1d9' }}>
                    <span>{p.completedCount}/{p.taskCount} tasks</span>
                    <span>{rate}% complete</span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Recent activity */}
      <section style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 22 }}>
        <h2 style={{ margin: '0 0 14px 0' }}>Recent activity</h2>
        {activitySummary.length === 0 ? (
          <p style={{ color: '#8b949e' }}>No activity yet.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
            {activitySummary.map((a) => (
              <div key={a.eventType} style={{ border: '1px solid #24282f', borderRadius: 12, background: '#0d1014', padding: 14 }}>
                <div style={{ color: '#8b949e', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>{a.eventType}</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: '#f4f4f5' }}>{a.count}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}