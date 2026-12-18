'use client'

import { useEffect, useState } from 'react'
import type { ResearchFinding, ResearchSource } from '@/lib/research'

const panel = { border: '1px solid #24282f', borderRadius: 14, background: '#111419', padding: 18 }
const input = { width: '100%', boxSizing: 'border-box' as const, background: '#0b0d10', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 9, padding: 11, font: 'inherit' }

export default function ResearchPanel() {
  const [models, setModels] = useState<string[]>([])
  const [model, setModel] = useState('')
  const [query, setQuery] = useState('')
  const [findings, setFindings] = useState<ResearchFinding[]>([])
  const [sources, setSources] = useState<ResearchSource[]>([])
  const [error, setError] = useState('')
  const [loadingModels, setLoadingModels] = useState(true)
  const [working, setWorking] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let active = true
    void fetch('/api/assistant', { cache: 'no-store' }).then(async response => {
      const body = await response.json()
      if (!response.ok) throw new Error(body.error || 'Could not connect to local Ollama.')
      if (active) {
        const names = Array.isArray(body.models) ? body.models.filter((name: unknown): name is string => typeof name === 'string') : []
        setModels(names)
        setModel(names[0] ?? '')
        if (!names.length) setError('No model is installed in Ollama yet. Install one locally, then refresh this page.')
      }
    }).catch(value => { if (active) setError(value instanceof Error ? value.message : 'Could not connect to local Ollama.') })
      .finally(() => { if (active) setLoadingModels(false) })
    return () => { active = false }
  }, [])

  async function research() {
    setWorking(true); setError(''); setFindings([]); setSources([]); setCopied(false)
    try {
      const response = await fetch('/api/research', {
        method: 'POST', headers: { 'content-type': 'application/json' }, cache: 'no-store',
        body: JSON.stringify({ query, model }),
      })
      const body = await response.json()
      if (!response.ok) throw new Error(body.error || 'Research could not be completed.')
      setFindings(body.result.findings)
      setSources(body.sources)
    } catch (value) {
      setError(value instanceof Error ? value.message : 'Research could not be completed.')
    } finally {
      setWorking(false)
    }
  }

  async function copyFindings() {
    const markdown = findings.map((finding, index) => {
      const citations = finding.sourceIds.map(id => {
        const source = sources.find(item => item.id === id)
        return source ? '[' + source.title + '](' + source.url + ')' : ''
      }).filter(Boolean).join(', ')
      return (index + 1) + '. ' + finding.text + ' (' + citations + ')'
    }).join('\\n\\n')
    await navigator.clipboard.writeText(markdown)
    setCopied(true)
  }

  return <div style={{ display: 'grid', gap: 16 }}>
    <section style={panel}>
      <p style={{ marginTop: 0, lineHeight: 1.55 }}>Ask a question. Personal OS searches up to five English Wikipedia articles and asks your local Ollama model to synthesize cited findings. Every finding must cite one of the retrieved sources.</p>
      <p style={{ color: '#fbbf24', fontSize: 13, lineHeight: 1.5 }}>Your question is sent to Wikimedia’s public search API. Retrieved article extracts and your question are sent to Ollama on this computer. No task data is included or saved by Personal OS.</p>
      <label htmlFor="research-model" style={{ display: 'block', fontWeight: 650, marginBottom: 7 }}>Local model</label>
      <select id="research-model" value={model} onChange={event => setModel(event.target.value)} disabled={loadingModels || !models.length} style={{ ...input, marginBottom: 14 }}>
        {!models.length && <option value="">{loadingModels ? 'Loading local models…' : 'No local models available'}</option>}
        {models.map(name => <option key={name} value={name}>{name}</option>)}
      </select>
      <label htmlFor="research-question" style={{ display: 'block', fontWeight: 650, marginBottom: 7 }}>Research question</label>
      <textarea id="research-question" value={query} onChange={event => setQuery(event.target.value)} maxLength={500} rows={4} placeholder="What evidence explains how urban trees reduce heat?" style={{ ...input, resize: 'vertical' }} />
      <small style={{ display: 'block', textAlign: 'right', color: '#8b949e' }}>{query.length}/500</small>
      {error && <p role="alert" style={{ color: '#ff7b72' }}>{error}</p>}
      <button type="button" onClick={() => void research()} disabled={working || loadingModels || !model || !query.trim()} style={{ marginTop: 8, background: '#7dd3fc', color: '#071018', border: 0, borderRadius: 9, padding: '10px 15px', fontWeight: 700 }}>{working ? 'Researching…' : 'Research question'}</button>
    </section>
    {findings.length > 0 && <section style={panel} aria-live="polite">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}><h2 style={{ margin: 0 }}>Cited findings</h2><button type="button" onClick={() => void copyFindings()} style={{ background: 'transparent', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 8, padding: '8px 11px' }}>{copied ? 'Copied' : 'Copy citations'}</button></div>
      <ol style={{ paddingLeft: 23 }}>
        {findings.map((finding, index) => <li key={index} style={{ margin: '16px 0', lineHeight: 1.6 }}>
          {finding.text}<div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 8, fontSize: 13 }}>{finding.sourceIds.map(id => { const source = sources.find(item => item.id === id); return source ? <a key={id} href={source.url} target="_blank" rel="noreferrer" style={{ color: '#7dd3fc' }}>{source.title}</a> : null })}</div>
        </li>)}
      </ol>
      <p style={{ color: '#8b949e', fontSize: 12, marginBottom: 0 }}>Source content comes from Wikipedia and is available under the license shown on each article page. Verify important claims against the cited articles.</p>
    </section>}
  </div>
}
