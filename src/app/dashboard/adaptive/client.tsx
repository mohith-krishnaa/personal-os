'use client'

import { useState, useEffect } from 'react'
import { acceptRescheduleSuggestion } from '../actions-adaptive'

type Accuracy = { totalEstimated: number; totalActual: number; tasksWithActual: number; avgAccuracy: number }
type Prediction = { date: string; predicted_minutes: number; confidence: number; task_count: number }
type Risk = { date: string; risk_level: 'low' | 'medium' | 'high'; reason: string; estimated_load_minutes: number; capacity_minutes: number }
type Suggestion = { id: string; type: string; task_id: string; title: string; reason: string; suggested_due_at: string | null; created_at: string }
type Pattern = { hour_of_day: number; day_of_week: number; completion_rate: number; avg_duration_minutes: number; task_count: number }

export default function AdaptiveClient() {
  const [accuracy, setAccuracy] = useState<Accuracy | null>(null)
  const [predictions, setPredictions] = useState<Prediction[]>([])
  const [risks, setRisks] = useState<Risk[]>([])
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [patterns, setPatterns] = useState<Pattern[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    loadInsights()
  }, [])

  async function loadInsights() {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/adaptive/insights')
      if (!res.ok) throw new Error('Failed to load insights')
      const data = await res.json()
      setAccuracy(data.accuracy)
      setPredictions(data.predictions ?? [])
      setRisks(data.risks ?? [])
      setSuggestions(data.suggestions ?? [])
      setPatterns(data.patterns ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load insights')
    } finally {
      setLoading(false)
    }
  }

  const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const dayName = (d: number) => weekdayNames[d]

  const riskColor = (level: string) => {
    switch (level) {
      case 'high': return '#ff7b72'
      case 'medium': return '#d29922'
      case 'low': return '#3fb950'
      default: return '#8b949e'
    }
  }

  return (
    <main style={{ maxWidth: 1100, margin: '0 auto', padding: '40px 20px', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', gap: 20, alignItems: 'center' }}>
        <div>
          <div style={{ color: '#8b949e', fontSize: 13, letterSpacing: 1 }}>PERSONAL OS</div>
          <h1 style={{ margin: '8px 0 4px', fontSize: 34 }}>Adaptive Scheduling</h1>
          <p style={{ color: '#8b949e', margin: 0 }}>Learn from your behavior, predict workload, and adapt your schedule.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => void loadInsights()} disabled={loading} style={{ background: '#f4f4f5', color: '#090a0c', border: 0, borderRadius: 8, padding: '10px 14px', fontWeight: 700, cursor: loading ? 'not-allowed' : 'pointer' }}>
            {loading ? 'Loading…' : 'Refresh'}
          </button>
          <a href="/dashboard" style={{ background: '#111419', color: '#c9d1d9', border: '1px solid #303640', borderRadius: 8, padding: '8px 12px', fontSize: 13, textDecoration: 'none' }}>← Back</a>
        </div>
      </header>

      {error && <div role="alert" style={{ background: '#ff7b72', color: '#090a0c', padding: 10, borderRadius: 8, fontSize: 13, marginBottom: 10 }}>{error}</div>}

      {loading && <div style={{ color: '#8b949e', textAlign: 'center', paddingTop: 40 }}>Loading insights…</div>}

      {!loading && (
        <>
          <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14, marginBottom: 20 }}>
            <div style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 18 }}>
              <div style={{ color: '#8b949e', fontSize: 12, marginBottom: 8 }}>Estimation accuracy</div>
              {accuracy ? (
                <div style={{ display: 'flex', gap: 12, alignItems: 'baseline' }}>
                  <div style={{ fontSize: 32, fontWeight: 700, color: '#f4f4f5' }}>{accuracy.avgAccuracy}%</div>
                  <div style={{ color: '#8b949e', fontSize: 13 }}>{accuracy.tasksWithActual} task(s) tracked</div>
                </div>
              ) : (
                <div style={{ color: '#8b949e', fontSize: 13 }}>No data yet</div>
              )}
              <div style={{ marginTop: 10, color: '#8b949e', fontSize: 12 }}>
                Estimated: {accuracy ? accuracy.totalEstimated : 0} min · Actual: {accuracy ? accuracy.totalActual : 0} min
              </div>
            </div>

            <div style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 18 }}>
              <div style={{ color: '#8b949e', fontSize: 12, marginBottom: 8 }}>Overload risks</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: risks.length > 0 ? '#ff7b72' : '#3fb950' }}>{risks.length}</div>
              <div style={{ color: '#8b949e', fontSize: 12, marginTop: 4 }}>{risks.length === 0 ? 'All clear' : 'Action needed'}</div>
            </div>

            <div style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 18 }}>
              <div style={{ color: '#8b949e', fontSize: 12, marginBottom: 8 }}>Adaptive suggestions</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#d2a8ff' }}>{suggestions.length}</div>
              <div style={{ color: '#8b949e', fontSize: 12, marginTop: 4 }}>{suggestions.length === 0 ? 'None needed' : 'Review below'}</div>
            </div>
          </section>

          <section style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <section style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>Workload prediction (next 7 days)</h2>
              {predictions.length === 0 ? (
                <p style={{ color: '#8b949e', fontSize: 13 }}>No prediction data yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {predictions.map((p) => {
                    const pct = Math.round((p.predicted_minutes / 480) * 100)
                    return (
                      <div key={p.date} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: 13, color: '#c9d1d9' }}>{new Date(p.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                          <span style={{ fontSize: 13, fontWeight: 600, color: '#f4f4f5' }}>{p.predicted_minutes} min</span>
                        </div>
                        <div style={{ height: 6, background: '#24282f', borderRadius: 3, overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${Math.min(100, pct)}%`, background: pct > 100 ? '#ff7b72' : pct > 80 ? '#d29922' : '#3fb950' }} />
                        </div>
                        <div style={{ fontSize: 11, color: '#8b949e' }}>{p.task_count} task(s) · {Math.round(p.confidence * 100)}% confidence</div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>

            <section style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>Overload risks</h2>
              {risks.length === 0 ? (
                <p style={{ color: '#8b949e', fontSize: 13 }}>No overload risks detected.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {risks.map((r) => (
                    <div key={r.date} style={{ border: '1px solid #24282f', borderRadius: 10, padding: 12, background: '#0d1014' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <span style={{ fontSize: 13, color: '#c9d1d9' }}>{new Date(r.date).toLocaleDateString()}</span>
                        <span style={{ fontSize: 11, fontWeight: 700, color: riskColor(r.risk_level), textTransform: 'uppercase' }}>{r.risk_level}</span>
                      </div>
                      <div style={{ color: '#f4f4f5', fontSize: 13, marginBottom: 6 }}>{r.reason}</div>
                      <div style={{ fontSize: 11, color: '#8b949e' }}>{r.estimated_load_minutes} min / {r.capacity_minutes} min capacity</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </section>

          <section style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 18, marginTop: 20 }}>
            <h2 style={{ margin: '0 0 14px 0', fontSize: 18 }}>Productivity patterns</h2>
            {patterns.length === 0 ? (
              <p style={{ color: '#8b949e', fontSize: 13 }}>No productivity data yet. Complete more tasks to see patterns.</p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                {patterns.slice(0, 6).map((p) => (
                  <div key={`${p.day_of_week}-${p.hour_of_day}`} style={{ border: '1px solid #24282f', borderRadius: 10, padding: 12, background: '#0d1014' }}>
                    <div style={{ fontSize: 11, color: '#8b949e', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>{dayName(p.day_of_week)} · {p.hour_of_day}:00</div>
                    <div style={{ fontSize: 24, fontWeight: 700, color: '#3fb950' }}>{p.completion_rate}%</div>
                    <div style={{ color: '#8b949e', fontSize: 12, marginTop: 4 }}>{p.task_count} task(s) · avg {p.avg_duration_minutes} min</div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 18, marginTop: 20 }}>
            <h2 style={{ margin: '0 0 14px 0', fontSize: 18 }}>Adaptive suggestions</h2>
            {suggestions.length === 0 ? (
              <p style={{ color: '#8b949e', fontSize: 13 }}>No suggestions at this time. Your schedule looks balanced.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {suggestions.map((s) => (
                  <div key={s.id} style={{ border: '1px solid #24282f', borderRadius: 10, padding: 12, background: '#0d1014', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#d2a8ff', textTransform: 'uppercase' }}>{s.type.replace(/_/g, ' ')}</span>
                      <span style={{ fontSize: 11, color: '#8b949e' }}>{new Date(s.created_at).toLocaleDateString()}</span>
                    </div>
                    <div style={{ fontWeight: 600, color: '#f4f4f5', fontSize: 14 }}>{s.title}</div>
                    <div style={{ color: '#c9d1d9', fontSize: 13 }}>{s.reason}</div>
                    {s.type === 'reschedule' && s.suggested_due_at && (
                      <form action={acceptRescheduleSuggestion} method="POST" style={{ display: 'flex', gap: 8 }}>
                        <input name="task_id" value={s.task_id} />
                        <input name="new_due_at" value={s.suggested_due_at} />
                        <button type="submit" style={{ background: '#3fb950', color: '#090a0c', border: 0, borderRadius: 6, padding: '8px 14px', fontWeight: 700 }}>Accept reschedule</button>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  )
}