'use client'

import { useEffect, useState } from 'react'
import { createAssistantTaskAction } from '../actions'
import type { AssistantMode, AssistantResult, AssistantTaskSuggestion } from '@/lib/assistant'

type AssistantTask = { id: string; title: string; status: string; priority: string; due_at: string | null; estimated_minutes: number | null }
type ProposedTask = AssistantTaskSuggestion & { requestId: string; added: boolean; error: string }

const card = { border: '1px solid #24282f', borderRadius: 14, background: '#111419', padding: 18 }

export default function AssistantPanel({ tasks }: { tasks: AssistantTask[] }) {
  const [models, setModels] = useState<string[]>([])
  const [model, setModel] = useState('')
  const [mode, setMode] = useState<AssistantMode>('brain_dump')
  const [text, setText] = useState('')
  const [taskId, setTaskId] = useState('')
  const [result, setResult] = useState<AssistantResult | null>(null)
  const [proposals, setProposals] = useState<ProposedTask[]>([])
  const [error, setError] = useState('')
  const [loadingModels, setLoadingModels] = useState(true)
  const [working, setWorking] = useState(false)

  useEffect(() => {
    let active = true
    void fetch('/api/assistant', { cache: 'no-store' }).then(async response => {
      const body = await response.json()
      if (!response.ok) throw new Error(body.error || 'Could not connect to your local model.')
      if (active) {
        const available = Array.isArray(body.models) ? body.models.filter((name: unknown): name is string => typeof name === 'string') : []
        setModels(available)
        setModel(available[0] ?? '')
        if (!available.length) setError('No model is installed in Ollama yet. Install one locally, then refresh this page.')
      }
    }).catch(value => { if (active) setError(value instanceof Error ? value.message : 'Could not connect to your local model.') })
      .finally(() => { if (active) setLoadingModels(false) })
    return () => { active = false }
  }, [])

  async function generate() {
    if (working || !model || (mode === 'brain_dump' && !text.trim()) || (mode === 'breakdown' && !taskId)) return
    setWorking(true); setError(''); setResult(null); setProposals([])
    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ mode, model, text, taskId: mode === 'breakdown' ? taskId : null }),
      })
      const body = await response.json()
      if (!response.ok) throw new Error(body.error || 'The local assistant could not complete the request.')
      const next = body as AssistantResult
      setResult(next)
      setProposals(next.tasks.map(task => ({ ...task, requestId: globalThis.crypto.randomUUID(), added: false, error: '' })))
    } catch (value) {
      setError(value instanceof Error ? value.message : 'The local assistant could not complete the request.')
    } finally { setWorking(false) }
  }

  async function addTask(task: ProposedTask) {
    if (task.added || working) return
    setWorking(true); setError('')
    try {
      await createAssistantTaskAction({
        title: task.title,
        description: task.description,
        estimated_minutes: task.estimated_minutes,
        parent_task_id: mode === 'breakdown' ? taskId : null,
        client_request_id: task.requestId,
      })
      setProposals(current => current.map(item => item.requestId === task.requestId ? { ...item, added: true, error: '' } : item))
    } catch (value) {
      const message = value instanceof Error ? value.message : 'Could not add this task.'
      setProposals(current => current.map(item => item.requestId === task.requestId ? { ...item, error: message } : item))
    } finally { setWorking(false) }
  }

  const labelStyle = { display: 'block', marginBottom: 7, color: '#b5bdc9', fontSize: 14 }
  const fieldStyle = { width: '100%', boxSizing: 'border-box' as const, background: '#0b0d10', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 9, padding: 10 }

  return <div style={{ display: 'grid', gap: 16 }}>
    <section style={card}>
      <p style={{ color: '#9ca3af', marginTop: 0 }}>Runs through the local Ollama server on the computer hosting Personal OS. Your task context stays local. The assistant only proposes; tasks are saved after you choose “Add to tasks.”</p>
      <label style={labelStyle} htmlFor="assistant-model">Local model</label>
      <select id="assistant-model" value={model} onChange={event => setModel(event.target.value)} disabled={loadingModels || !models.length} style={{ ...fieldStyle, marginBottom: 14 }}>
        {!models.length && <option value="">{loadingModels ? 'Loading local models…' : 'No local models available'}</option>}
        {models.map(name => <option key={name} value={name}>{name}</option>)}
      </select>

      <div role="group" aria-label="Assistant action" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        {([['brain_dump', 'Turn notes into tasks'], ['breakdown', 'Break down a task'], ['briefing', 'Daily briefing']] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={mode === value} onClick={() => { setMode(value); setResult(null); setProposals([]); setError('') }} style={{ background: mode === value ? '#f4f4f5' : 'transparent', color: mode === value ? '#090a0c' : '#f4f4f5', border: '1px solid #303640', borderRadius: 9, padding: '9px 12px' }}>{label}</button>)}
      </div>

      {mode === 'brain_dump' && <div style={{ marginBottom: 14 }}><label htmlFor="brain-dump" style={labelStyle}>What’s on your mind?</label><textarea id="brain-dump" value={text} onChange={event => setText(event.target.value)} maxLength={4000} rows={6} placeholder="Write a few notes, commitments, or ideas…" style={{ ...fieldStyle, resize: 'vertical' }} /><small style={{ color: '#8b949e' }}>{text.length}/4000</small></div>}
      {mode === 'breakdown' && <div style={{ marginBottom: 14 }}><label htmlFor="breakdown-task" style={labelStyle}>Task to break down</label><select id="breakdown-task" value={taskId} onChange={event => setTaskId(event.target.value)} style={{ ...fieldStyle, marginBottom: 10 }}><option value="">Choose a task</option>{tasks.map(task => <option key={task.id} value={task.id}>{task.title} · {task.status}</option>)}</select><label htmlFor="breakdown-notes" style={labelStyle}>Optional instructions</label><textarea id="breakdown-notes" value={text} onChange={event => setText(event.target.value)} maxLength={2000} rows={3} placeholder="Anything the assistant should account for?" style={{ ...fieldStyle, resize: 'vertical' }} /></div>}
      {mode === 'briefing' && <p style={{ color: '#9ca3af' }}>Create a short focus briefing from your current open tasks.</p>}
      {error && <p role="alert" style={{ color: '#ff7b72' }}>{error}</p>}
      <button type="button" onClick={() => void generate()} disabled={working || loadingModels || !model || (mode === 'brain_dump' && !text.trim()) || (mode === 'breakdown' && !taskId)} style={{ background: '#7dd3fc', color: '#071018', border: 0, borderRadius: 9, padding: '10px 15px', fontWeight: 700 }}>{working ? 'Working…' : mode === 'briefing' ? 'Create briefing' : 'Get suggestions'}</button>
    </section>

    {result && <section style={card} aria-live="polite"><h2 style={{ marginTop: 0 }}>Assistant response</h2><p style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{result.summary}</p>{result.focusTaskIds.length > 0 && <div><strong>Suggested focus</strong><ul>{result.focusTaskIds.map(id => <li key={id}>{tasks.find(task => task.id === id)?.title ?? 'Task'}</li>)}</ul></div>}{proposals.map(task => <article key={task.requestId} style={{ borderTop: '1px solid #303640', padding: '14px 0', display: 'flex', alignItems: 'flex-start', gap: 14 }}><div style={{ flex: 1 }}><strong>{task.title}</strong>{task.description && <p style={{ color: '#9ca3af', margin: '6px 0' }}>{task.description}</p>}<small style={{ color: '#8b949e' }}>{task.estimated_minutes ? `${task.estimated_minutes} min estimate` : 'No estimate'}</small>{task.error && <p role="alert" style={{ color: '#ff7b72' }}>{task.error}</p>}</div><button type="button" onClick={() => void addTask(task)} disabled={working || task.added} style={{ background: task.added ? '#303640' : '#f4f4f5', color: task.added ? '#c3cbd5' : '#090a0c', border: 0, borderRadius: 8, padding: '8px 12px' }}>{task.added ? 'Added' : 'Add to tasks'}</button></article>)}</section>}
  </div>
}
