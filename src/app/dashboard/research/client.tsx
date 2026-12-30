'use client'

import { useState, useEffect } from 'react'
import type { ResearchSession, ResearchSource, ResearchResult } from '@/types/research'

export default function ResearchClient() {
  const [sessions, setSessions] = useState<ResearchSession[]>([])
  const [activeSession, setActiveSession] = useState<ResearchSession | null>(null)
  const [sources, setSources] = useState<ResearchSource[]>([])
  const [result, setResult] = useState<ResearchResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState(false)
  const [searching, setSearching] = useState(false)
  const [extracting, setExtracting] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newQuery, setNewQuery] = useState('')
  const [searchResults, setSearchResults] = useState<{ url: string; title: string; snippet: string }[]>([])
  const [extractedContent, setExtractedContent] = useState<{ url: string; title: string | null; content: string | null; snippet: string | null } | null>(null)
  const [answer, setAnswer] = useState('')
  const [citations, setCitations] = useState<string[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    loadSessions()
  }, [])

  async function loadSessions() {
    setLoading(true)
    try {
      const res = await fetch('/api/research/sessions')
      const data = await res.json()
      setSessions(data.sessions ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sessions')
    } finally {
      setLoading(false)
    }
  }

  async function loadSession(id: string) {
    setLoading(true)
    try {
      const res = await fetch(`/api/research/sessions/${id}`)
      const data = await res.json()
      setActiveSession(data.session)
      setSources(data.session.sources ?? [])
      setResult(data.session.result ?? null)
      setAnswer(data.session.result?.answer ?? '')
      setCitations(data.session.result?.citations ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load session')
    } finally {
      setLoading(false)
    }
  }

  async function createSession() {
    if (!newTitle.trim() || !newQuery.trim()) return
    setCreating(true)
    setError('')
    try {
      const res = await fetch('/api/research/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newTitle, query: newQuery }),
      })
      if (!res.ok) throw new Error('Failed to create session')
      const data = await res.json()
      setNewTitle('')
      setNewQuery('')
      setSessions(prev => [data.session, ...prev])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create session')
    } finally {
      setCreating(false)
    }
  }

  async function deleteSession(id: string) {
    if (!confirm('Delete this research session?')) return
    try {
      const res = await fetch(`/api/research/sessions/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete session')
      setSessions(prev => prev.filter(s => s.id !== id))
      if (activeSession?.id === id) {
        setActiveSession(null)
        setSources([])
        setResult(null)
        setAnswer('')
        setCitations([])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete session')
    }
  }

  async function searchWeb() {
    if (!newQuery.trim()) return
    setSearching(true)
    setError('')
    try {
      const res = await fetch('/api/research/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: newQuery }),
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setSearchResults(data.results ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed')
    } finally {
      setSearching(false)
    }
  }

  async function extractContent(url: string) {
    setExtracting(true)
    setError('')
    try {
      const res = await fetch('/api/research/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setExtractedContent(data.result)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Extraction failed')
    } finally {
      setExtracting(false)
    }
  }

  async function saveResult() {
    if (!activeSession) return
    try {
      const res = await fetch('/api/research/result', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: activeSession.id, answer, citations }),
      })
      if (!res.ok) throw new Error('Failed to save result')
      await loadSession(activeSession.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save result')
    }
  }

  return (
    <main style={{ maxWidth: 1200, margin: '0 auto', padding: '40px 20px', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', gap: 20, alignItems: 'center' }}>
        <div>
          <div style={{ color: '#8b949e', fontSize: 13, letterSpacing: 1 }}>PERSONAL OS</div>
          <h1 style={{ margin: '8px 0 4px', fontSize: 34 }}>Research Agent</h1>
          <p style={{ color: '#8b949e', margin: 0 }}>Research topics, extract sources, and save findings with citations.</p>
        </div>
        <a href="/dashboard" style={{ background: '#f4f4f5', color: '#090a0c', borderRadius: 10, padding: '10px 14px', fontWeight: 700, textDecoration: 'none' }}>← Back to dashboard</a>
      </header>

      {error && <div role="alert" style={{ background: '#ff7b72', color: '#090a0c', padding: 10, borderRadius: 8, fontSize: 13, marginBottom: 10 }}>{error}</div>}

      <section style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: 20, alignItems: 'start' }}>
        <section style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: 20 }}>Sessions</h2>
            {sessions.length > 0 && (
              <button onClick={() => { setActiveSession(null); setSources([]); setResult(null); setAnswer(''); setCitations([]) }} style={{ background: 'transparent', color: '#8b949e', border: '1px solid #303640', borderRadius: 6, padding: '4px 8px', fontSize: 12, cursor: 'pointer' }}>Clear</button>
            )}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); void createSession() }} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
              placeholder="Session title"
              disabled={creating}
              style={{ background: '#0b0d10', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 8, padding: 8 }}
            />
            <input
              value={newQuery}
              onChange={e => setNewQuery(e.target.value)}
              placeholder="Research query (e.g. 'remote work productivity trends 2026')"
              disabled={creating}
              style={{ background: '#0b0d10', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 8, padding: 8 }}
            />
            <button type="submit" disabled={creating || !newTitle.trim() || !newQuery.trim()} style={{ background: '#f4f4f5', color: '#090a0c', border: 0, borderRadius: 8, padding: 8, fontWeight: 700, cursor: creating ? 'not-allowed' : 'pointer' }}>
              {creating ? 'Creating…' : 'Create session'}
            </button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {loading ? <div style={{ color: '#8b949e', fontSize: 12 }}>Loading…</div> : sessions.length === 0 ? (
              <p style={{ color: '#8b949e', fontSize: 13, margin: 0 }}>No research sessions yet.</p>
            ) : (
              sessions.map((s) => (
                <div key={s.id} onClick={() => void loadSession(s.id)} style={{ border: '1px solid #24282f', borderRadius: 10, padding: 10, cursor: 'pointer',
                  background: activeSession?.id === s.id ? '#161b22' : 'transparent',
                  transition: 'background 0.2s' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ fontWeight: 600, color: '#f4f4f5', fontSize: 14 }}>{s.title}</div>
                    <span style={{ fontSize: 11, color: s.status === 'completed' ? '#3fb950' : s.status === 'failed' ? '#ff7b72' : '#8b949e', textTransform: 'uppercase' }}>{s.status}</span>
                  </div>
                  <div style={{ color: '#8b949e', fontSize: 12, marginTop: 4 }}>{s.query}</div>
                  <div style={{ fontSize: 11, color: '#8b949e', marginTop: 4 }}>{new Date(s.created_at).toLocaleDateString()}</div>
                  <form onSubmit={(e) => { e.preventDefault(); void deleteSession(s.id) }} style={{ marginTop: 8, display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" style={{ background: 'transparent', color: '#ff7b72', border: '1px solid #ff7b72', borderRadius: 6, padding: '4px 8px', fontSize: 11 }}>Delete</button>
                  </form>
                </div>
              ))
            )}
          </div>
        </section>

        <section style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 18, display: 'flex', flexDirection: 'column', gap: 14, minHeight: 600 }}>
          {!activeSession ? (
            <div style={{ color: '#8b949e', textAlign: 'center', paddingTop: 60 }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>🔍</div>
              <p>Select or create a research session to begin.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 20 }}>{activeSession.title}</h2>
                  <p style={{ color: '#8b949e', margin: '4px 0 0', fontSize: 13 }}>{activeSession.query}</p>
                </div>
                <span style={{ fontSize: 11, color: activeSession.status === 'completed' ? '#3fb950' : activeSession.status === 'failed' ? '#ff7b72' : '#8b949e', textTransform: 'uppercase' }}>{activeSession.status}</span>
              </div>

              <div style={{ border: '1px solid #24282f', borderRadius: 10, padding: 12, background: '#0d1014' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontWeight: 600, color: '#c9d1d9', fontSize: 13 }}>Web search</span>
                  {searching && <span style={{ fontSize: 11, color: '#8b949e' }}>Searching…</span>}
                </div>
                <form onSubmit={(e) => { e.preventDefault(); void searchWeb() }} style={{ display: 'flex', gap: 6 }}>
                  <input
                    value={newQuery}
                    onChange={e => setNewQuery(e.target.value)}
                    placeholder="Search the web…"
                    disabled={searching}
                    style={{ flex: 1, background: '#0b0d10', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 6, padding: '8px 10px' }}
                  />
                  <button type="submit" disabled={searching || !newQuery.trim()} style={{ background: '#f4f4f5', color: '#090a0c', border: 0, borderRadius: 6, padding: '8px 14px', fontWeight: 700, cursor: searching ? 'not-allowed' : 'pointer' }}>Search</button>
                </form>
                {searchResults.length > 0 && (
                  <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {searchResults.map((r, i) => (
                      <div key={i} style={{ border: '1px solid #24282f', borderRadius: 8, padding: 8, background: '#0b0d10' }}>
                        <div style={{ fontWeight: 600, color: '#f4f4f5', fontSize: 13 }}>{r.title}</div>
                        <div style={{ color: '#8b949e', fontSize: 11, marginTop: 2 }}>{r.url}</div>
                        <div style={{ color: '#c9d1d9', fontSize: 12, marginTop: 4 }}>{r.snippet}</div>
                        <button onClick={() => void extractContent(r.url)} style={{ marginTop: 6, background: 'transparent', color: '#3fb950', border: '1px solid #3fb950', borderRadius: 6, padding: '4px 8px', fontSize: 11, cursor: 'pointer' }}>Extract content</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {extractedContent && (
                <div style={{ border: '1px solid #24282f', borderRadius: 10, padding: 12, background: '#0d1014', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 600, color: '#c9d1d9', fontSize: 13 }}>Extracted content</span>
                    <button onClick={() => setExtractedContent(null)} style={{ background: 'transparent', color: '#8b949e', border: '1px solid #303640', borderRadius: 6, padding: '4px 8px', fontSize: 11 }}>Close</button>
                  </div>
                  <div style={{ fontWeight: 600, color: '#f4f4f5', fontSize: 14 }}>{extractedContent.title || extractedContent.url}</div>
                  <div style={{ color: '#8b949e', fontSize: 11 }}>{extractedContent.url}</div>
                  <div style={{ color: '#c9d1d9', fontSize: 12, maxHeight: 200, overflowY: 'auto' }}>{extractedContent.snippet || 'No content extracted.'}</div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => {
                      setCitations(prev => prev.includes(extractedContent!.url) ? prev : [...prev, extractedContent!.url])
                      setExtractedContent(null)
                    }} style={{ background: '#3fb950', color: '#090a0c', border: 0, borderRadius: 6, padding: '6px 10px', fontWeight: 700, fontSize: 12 }}>Add citation</button>
                    <button onClick={() => setExtractedContent(null)} style={{ background: 'transparent', color: '#8b949e', border: '1px solid #303640', borderRadius: 6, padding: '6px 10px', fontSize: 12 }}>Cancel</button>
                  </div>
                </div>
              )}

              <div style={{ border: '1px solid #24282f', borderRadius: 10, padding: 12, background: '#0d1014', flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 600, color: '#c9d1d9', fontSize: 13 }}>Research answer</span>
                  <span style={{ fontSize: 11, color: '#8b949e' }}>{citations.length} citation(s)</span>
                </div>
                <textarea
                  value={answer}
                  onChange={e => setAnswer(e.target.value)}
                  placeholder="Write your research answer here, citing sources…"
                  rows={10}
                  style={{ background: '#0b0d10', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 6, padding: 8, fontFamily: 'inherit', resize: 'vertical', flex: 1 }}
                />
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {citations.map((cite, i) => (
                    <span key={i} style={{ background: '#0d1014', border: '1px solid #303640', borderRadius: 6, padding: '4px 8px', fontSize: 11, color: '#c9d1d9', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span style={{ fontSize: 9, color: '#8b949e' }}>{i + 1}</span> {cite.length > 40 ? cite.slice(0, 40) + '…' : cite}
                      <button onClick={() => setCitations(prev => prev.filter((_, idx) => idx !== i))} style={{ background: 'transparent', color: '#ff7b72', border: '1px solid #ff7b72', borderRadius: 4, padding: '1px 4px', fontSize: 10, cursor: 'pointer' }}>×</button>
                    </span>
                  ))}
                  <input
                    placeholder="Add citation URL…"
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); setCitations(prev => [...prev, e.currentTarget.value]); e.currentTarget.value = '' } }}
                    style={{ background: '#0b0d10', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 6, padding: '4px 8px', fontSize: 11, flex: 1 }}
                  />
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => void saveResult()} disabled={!answer.trim()} style={{ background: answer.trim() ? '#f4f4f5' : '#303640', color: answer.trim() ? '#090a0c' : '#8b949e', border: 0, borderRadius: 6, padding: '8px 14px', fontWeight: 700, cursor: !answer.trim() ? 'not-allowed' : 'pointer' }}>Save result</button>
                </div>
              </div>

              {result && (
                <div style={{ border: '1px solid #24282f', borderRadius: 10, padding: 12, background: '#0d1014' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span style={{ fontWeight: 600, color: '#c9d1d9', fontSize: 13 }}>Saved answer</span>
                    <span style={{ fontSize: 11, color: '#3fb950' }}>✓ Completed</span>
                  </div>
                  <div style={{ color: '#c9d1d9', fontSize: 13, whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{result.answer}</div>
                  {result.citations && result.citations.length > 0 && (
                    <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <span style={{ fontSize: 11, color: '#8b949e', fontWeight: 600, textTransform: 'uppercase' }}>Citations</span>
                      {result.citations.map((c, i) => (
                        <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <span style={{ fontSize: 11, color: '#3fb950' }}>{i + 1}</span>
                          <span style={{ fontSize: 12, color: '#c9d1d9' }}>{c}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </section>
    </main>
  )
}