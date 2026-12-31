'use client'

import { useState, useEffect, useRef } from 'react'
import type { AIMessage } from '@/lib/ai-service'
import { getAIToolDefinitions } from '@/lib/ai-service'

export default function AIClient() {
  const [messages, setMessages] = useState<AIMessage[]>([])
  const [input, setInput] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)
  const [createdItems, setCreatedItems] = useState<{ type: string; title: string }[]>([])
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const [recentTasks, setRecentTasks] = useState<{ id: string; title: string }[]>([])
  useEffect(() => {
    fetch('/api/ai/context').then(r => r.json()).then((data: { tasks: { id: string; title: string }[] }) => {
      setRecentTasks(data.tasks ?? [])
    }).catch(() => { /* ignore */ })
  }, [])

  async function sendMessage() {
    if (!input.trim()) return
    const userMsg: AIMessage = { role: 'user', content: input.trim() }
    setMessages(prev => [...prev, userMsg])
    setInput('')
    setIsProcessing(true)

    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages, userMsg],
          tools: getAIToolDefinitions(),
          recentTasks,
          timeZone,
        }),
      })

      if (!response.ok) {
        const errMsg = await response.text()
        setMessages(prev => [...prev, { role: 'assistant', content: `Error: ${errMsg}` }])
        return
      }

      const result = await response.json()
      const assistantMsg: AIMessage = { role: 'assistant', content: result.content || '' }

      if (result.toolCalls && result.toolCalls.length > 0) {
        assistantMsg.toolCalls = result.toolCalls
        for (const call of result.toolCalls) {
          const execResponse = await fetch('/api/ai/execute', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: call.name, arguments: call.arguments }),
          })
          const toolResult = await execResponse.json()
          if (toolResult.success && toolResult.data) {
            const data = toolResult.data as { id?: string; title?: string }
            const title = data.title
            if (title) {
              setCreatedItems(prev => [...prev, { type: call.name as string, title }])
            }
          }
          setMessages(prev => [...prev, {
            role: 'tool',
            content: JSON.stringify(toolResult),
            toolCalls: [{ id: call.id, name: call.name, arguments: call.arguments }],
          }])
        }

        const followUp = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: [...messages, userMsg, assistantMsg, ...(result.toolCalls.map((call: any) => ({
              role: 'tool',
              content: JSON.stringify({ success: true, data: 'completed' }),
              toolCalls: [{ id: call.id, name: call.name, arguments: call.arguments }],
            })))],
            tools: getAIToolDefinitions(),
            recentTasks,
            timeZone,
          }),
        })
        if (followUp.ok) {
          const followUpResult = await followUp.json()
          setMessages(prev => [...prev, { role: 'assistant', content: followUpResult.content || '' }])
        }
      } else {
        setMessages(prev => [...prev, assistantMsg])
      }
    } catch (err) {
      setMessages(prev => [...prev, { role: 'assistant', content: `Error: ${err instanceof Error ? err.message : 'Unknown error'}` }])
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <main style={{ maxWidth: 900, margin: '0 auto', padding: '40px 20px', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', gap: 20, alignItems: 'center' }}>
        <div>
          <div style={{ color: '#8b949e', fontSize: 13, letterSpacing: 1 }}>PERSONAL OS</div>
          <h1 style={{ margin: '8px 0 4px', fontSize: 34 }}>AI Assistant</h1>
          <p style={{ color: '#8b949e', margin: 0 }}>Brain dump, plan, and break down tasks with AI assistance.</p>
        </div>
        <a href="/dashboard" style={{ background: '#f4f4f5', color: '#090a0c', borderRadius: 10, padding: '10px 14px', fontWeight: 700, textDecoration: 'none' }}>← Back to dashboard</a>
      </header>

      <section style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <span style={{ color: '#8b949e', fontSize: 12, fontWeight: 600 }}>Recent tasks (context)</span>
        </div>
        {recentTasks.length === 0 ? (
          <p style={{ color: '#8b949e', fontSize: 13, margin: 0 }}>No recent tasks. Create some to provide context.</p>
        ) : (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {recentTasks.map(t => (
              <span key={t.id} style={{ fontSize: 12, color: '#c9d1d9', background: '#0b0d10', border: '1px solid #303640', borderRadius: 6, padding: '4px 8px' }}>{t.title}</span>
            ))}
          </div>
        )}
      </section>

      <section style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 20, flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14, paddingRight: 8 }}>
          {messages.map((msg, i) => {
            if (msg.role === 'user') {
              return <div key={i} style={{ alignSelf: 'flex-end', maxWidth: '80%' }}>
                <div style={{ background: '#2d6a4f', color: '#f4f4f5', padding: '10px 14px', borderRadius: 14, borderBottomRightRadius: 4 }}>{msg.content}</div>
              </div>
            }
            if (msg.role === 'tool') {
              const call = msg.toolCalls?.[0]
              return <div key={i} style={{ alignSelf: 'flex-start', maxWidth: '85%', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 11, color: '#8b949e', marginBottom: 2 }}>{call?.name ?? 'tool'}</div>
                <div style={{ background: '#0d1014', color: '#c9d1d9', padding: '8px 12px', borderRadius: 10, borderTopLeftRadius: 4, fontSize: 12, fontFamily: 'monospace', whiteSpace: 'pre-wrap', maxHeight: 200, overflowY: 'auto' }}>{msg.content}</div>
              </div>
            }
            return <div key={i} style={{ alignSelf: 'flex-start', maxWidth: '85%' }}>
              <div style={{ background: '#161b22', color: '#f4f4f5', padding: '10px 14px', borderRadius: 14, borderTopLeftRadius: 4, whiteSpace: 'pre-wrap' }}>{msg.content}</div>
            </div>
          })}
          {createdItems.length > 0 && (
            <div key="created" style={{ alignSelf: 'flex-start', maxWidth: '85%', marginTop: 10 }}>
              <div style={{ fontSize: 11, color: '#8b949e', marginBottom: 6 }}>Created items:</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {createdItems.map((item, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', background: '#0b0d10', border: '1px solid #303640', borderRadius: 8 }}>
                    <span style={{ fontSize: 11, color: '#3fb950' }}>{item.type.replace(/_/g, ' ')}</span>
                    <span style={{ flex: 1, color: '#f4f4f5', fontSize: 13 }}>{item.title}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div style={{ marginTop: 16, borderTop: '1px solid #24282f', paddingTop: 12 }}>
          <form onSubmit={(e) => { e.preventDefault(); void sendMessage() }} style={{ display: 'flex', gap: 8 }}>
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Brain dump: 'I need to plan my week, review the quarterly report, and call the doctor'"
              aria-label="AI message"
              disabled={isProcessing}
              style={{ flex: 1, background: '#0b0d10', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 10, padding: '10px 14px', fontSize: 14 }}
            />
            <button
              type="submit"
              disabled={isProcessing || !input.trim()}
              style={{ background: isProcessing ? '#303640' : '#f4f4f5', color: isProcessing ? '#8b949e' : '#090a0c', border: 0, borderRadius: 10, padding: '10px 18px', fontWeight: 700, cursor: isProcessing ? 'not-allowed' : 'pointer' }}
            >
              {isProcessing ? 'Thinking…' : 'Send'}
            </button>
          </form>
        </div>
      </section>
    </main>
  )
}