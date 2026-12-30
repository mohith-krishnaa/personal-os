'use client'

import { useState, useEffect } from 'react'
import type { Task, TaskPriority } from '@/types/task'
import type { Subtask } from '@/types/subtask'
import type { ChecklistItem } from '@/types/checklist'
import { updateTaskAction } from './actions'
import { listSubtasksAction, createSubtaskAction, updateSubtaskAction, deleteSubtaskAction } from './actions-subtasks'
import { listChecklistsAction, createChecklistAction, updateChecklistAction, deleteChecklistAction } from './actions-checklists'

function localValue(value: string | null) {
  if (!value) return ''
  const date = new Date(value)
  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

export default function EditTask({ task }: { task: Task }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState(task.title)
  const [priority, setPriority] = useState<TaskPriority>(task.priority)
  const [minutes, setMinutes] = useState(task.estimated_minutes?.toString() ?? '')
  const [dueAt, setDueAt] = useState(localValue(task.due_at))
  const [start, setStart] = useState(localValue(task.scheduled_start))
  const [end, setEnd] = useState(localValue(task.scheduled_end))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const [subtasks, setSubtasks] = useState<Subtask[]>([])
  const [checklists, setChecklists] = useState<ChecklistItem[]>([])
  const [subtaskTitle, setSubtaskTitle] = useState('')
  const [checklistTitle, setChecklistTitle] = useState('')
  const [loadingSubtasks, setLoadingSubtasks] = useState(false)

  useEffect(() => {
    setLoadingSubtasks(true)
    Promise.all([
      listSubtasksAction(task.id).then(setSubtasks),
      listChecklistsAction(task.id).then(setChecklists),
    ]).finally(() => setLoadingSubtasks(false))
  }, [task.id])

  async function save() {
    setSaving(true); setError('')
    try {
      await updateTaskAction(task.id, { title, priority, estimated_minutes: minutes ? Number(minutes) : null, due_at: dueAt ? new Date(dueAt).toISOString() : null, scheduled_start: start ? new Date(start).toISOString() : null, scheduled_end: end ? new Date(end).toISOString() : null })
      setOpen(false)
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not update task.') }
    finally { setSaving(false) }
  }

  async function addSubtask() {
    const value = subtaskTitle.trim()
    if (!value) return
    try {
      await createSubtaskAction(new FormData())
      // FormData approach won't work here; construct manually
      const fd = new FormData()
      fd.append('title', value)
      fd.append('task_id', task.id)
      await createSubtaskAction(fd)
      setSubtaskTitle('')
      const updated = await listSubtasksAction(task.id)
      setSubtasks(updated)
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not add subtask.') }
  }

  async function toggleSubtask(id: string, completed: boolean) {
    try {
      const fd = new FormData()
      fd.append('id', id)
      fd.append('completed', String(!completed))
      await updateSubtaskAction(fd)
      const updated = await listSubtasksAction(task.id)
      setSubtasks(updated)
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not update subtask.') }
  }

  async function deleteSubtask(id: string) {
    try {
      const fd = new FormData()
      fd.append('id', id)
      await deleteSubtaskAction(fd)
      const updated = await listSubtasksAction(task.id)
      setSubtasks(updated)
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not delete subtask.') }
  }

  async function addChecklist() {
    const value = checklistTitle.trim()
    if (!value) return
    try {
      const fd = new FormData()
      fd.append('title', value)
      fd.append('task_id', task.id)
      await createChecklistAction(fd)
      setChecklistTitle('')
      const updated = await listChecklistsAction(task.id)
      setChecklists(updated)
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not add checklist item.') }
  }

  async function toggleChecklist(id: string, completed: boolean) {
    try {
      const fd = new FormData()
      fd.append('id', id)
      fd.append('completed', String(!completed))
      await updateChecklistAction(fd)
      const updated = await listChecklistsAction(task.id)
      setChecklists(updated)
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not update checklist item.') }
  }

  async function deleteChecklist(id: string) {
    try {
      const fd = new FormData()
      fd.append('id', id)
      await deleteChecklistAction(fd)
      const updated = await listChecklistsAction(task.id)
      setChecklists(updated)
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not delete checklist item.') }
  }

  if (!open) return <button onClick={() => setOpen(true)} aria-label={`Edit ${task.title}`} style={{ background: 'transparent', color: '#8b949e', border: '1px solid #303640', borderRadius: 8, padding: '5px 8px' }}>Edit</button>

  return (
    <div style={{ display: 'grid', gap: 10, padding: 14, border: '1px solid #303640', borderRadius: 12, background: '#0d1014', marginTop: 8, maxWidth: 520 }}>
      <input value={title} onChange={e => setTitle(e.target.value)} aria-label="Task title" style={{ background: '#111419', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 8, padding: 8 }} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <select value={priority} onChange={e => setPriority(e.target.value as TaskPriority)} aria-label="Priority" style={{ background: '#111419', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 8, padding: 8 }}><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option></select>
        <input type="number" min="1" value={minutes} onChange={e => setMinutes(e.target.value)} placeholder="Minutes" aria-label="Estimated minutes" style={{ background: '#111419', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 8, padding: 8 }} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
        <input type="datetime-local" value={dueAt} onChange={e => setDueAt(e.target.value)} aria-label="Due date" style={{ background: '#111419', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 8, padding: 8 }} />
        <input type="datetime-local" value={start} onChange={e => setStart(e.target.value)} aria-label="Scheduled start" style={{ background: '#111419', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 8, padding: 8 }} />
        <input type="datetime-local" value={end} onChange={e => setEnd(e.target.value)} aria-label="Scheduled end" style={{ background: '#111419', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 8, padding: 8 }} />
      </div>

      {/* Subtasks */}
      <section style={{ borderTop: '1px solid #24282f', paddingTop: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ color: '#c9d1d9', fontSize: 13, fontWeight: 600 }}>Subtasks</span>
          <div style={{ display: 'flex', gap: 6 }}>
            <input value={subtaskTitle} onChange={e => setSubtaskTitle(e.target.value)} placeholder="Add subtask…" style={{ background: '#0b0d10', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 6, padding: '6px 8px', fontSize: 12, flex: 1 }} />
            <button onClick={() => void addSubtask()} disabled={!subtaskTitle.trim()} style={{ background: '#f4f4f5', color: '#090a0c', border: 0, borderRadius: 6, padding: '6px 10px', fontSize: 12, fontWeight: 700 }}>Add</button>
          </div>
        </div>
        {loadingSubtasks ? <div style={{ color: '#8b949e', fontSize: 12 }}>Loading subtasks…</div> : subtasks.length === 0 ? <p style={{ color: '#8b949e', fontSize: 12, margin: 0 }}>No subtasks yet.</p> : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {subtasks.map((st) => (
              <div key={st.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button onClick={() => void toggleSubtask(st.id, st.completed)} style={{ width: 20, height: 20, borderRadius: 5, border: '1px solid #3a404a', background: 'transparent', color: '#f4f4f5' }}>
                  {st.completed ? '✓' : '○'}
                </button>
                <span style={{ flex: 1, color: st.completed ? '#737b86' : '#f4f4f5', textDecoration: st.completed ? 'line-through' : 'none', fontSize: 13 }}>{st.title}</span>
                <button onClick={() => void deleteSubtask(st.id)} style={{ background: 'transparent', color: '#ff7b72', border: '1px solid #ff7b72', borderRadius: 6, padding: '2px 8px', fontSize: 11 }}>Delete</button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Checklists */}
      <section style={{ borderTop: '1px solid #24282f', paddingTop: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ color: '#c9d1d9', fontSize: 13, fontWeight: 600 }}>Checklist</span>
          <div style={{ display: 'flex', gap: 6 }}>
            <input value={checklistTitle} onChange={e => setChecklistTitle(e.target.value)} placeholder="Add checklist item…" style={{ background: '#0b0d10', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 6, padding: '6px 8px', fontSize: 12, flex: 1 }} />
            <button onClick={() => void addChecklist()} disabled={!checklistTitle.trim()} style={{ background: '#f4f4f5', color: '#090a0c', border: 0, borderRadius: 6, padding: '6px 10px', fontSize: 12, fontWeight: 700 }}>Add</button>
          </div>
        </div>
        {checklists.length === 0 ? <p style={{ color: '#8b949e', fontSize: 12, margin: 0 }}>No checklist items yet.</p> : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {checklists.map((cl) => (
              <div key={cl.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button onClick={() => void toggleChecklist(cl.id, cl.completed)} style={{ width: 20, height: 20, borderRadius: 5, border: '1px solid #3a404a', background: 'transparent', color: '#f4f4f5' }}>
                  {cl.completed ? '✓' : '○'}
                </button>
                <span style={{ flex: 1, color: cl.completed ? '#737b86' : '#f4f4f5', textDecoration: cl.completed ? 'line-through' : 'none', fontSize: 13 }}>{cl.title}</span>
                <button onClick={() => void deleteChecklist(cl.id)} style={{ background: 'transparent', color: '#ff7b72', border: '1px solid #ff7b72', borderRadius: 6, padding: '2px 8px', fontSize: 11 }}>Delete</button>
              </div>
            ))}
          </div>
        )}
      </section>

      {error && <div role="alert" style={{ color: '#ff7b72', fontSize: 12 }}>{error}</div>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button type="button" onClick={() => setOpen(false)} style={{ background: 'transparent', color: '#8b949e', border: '1px solid #303640', borderRadius: 8, padding: 8 }}>Cancel</button><button onClick={() => void save()} disabled={saving || !title.trim()} style={{ background: '#f4f4f5', color: '#090a0c', border: 0, borderRadius: 8, padding: 8, fontWeight: 700 }}>{saving ? 'Saving…' : 'Save'}</button></div>
    </div>
  )
}