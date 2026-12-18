'use client'

import { useEffect, useState } from 'react'
import type { SchedulePlan, ScheduleTask } from '@/lib/scheduling'
import { buildAdaptiveSchedule } from '@/lib/scheduling'
import { scheduleTaskAction } from '../actions'

const panel = { border: '1px solid #24282f', borderRadius: 14, background: '#111419', padding: 18 }
const control = { background: '#0b0d10', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 8, padding: 9, font: 'inherit' }
const dayOptions = [{ value: 1, label: 'Mon' }, { value: 2, label: 'Tue' }, { value: 3, label: 'Wed' }, { value: 4, label: 'Thu' }, { value: 5, label: 'Fri' }, { value: 6, label: 'Sat' }, { value: 0, label: 'Sun' }]

function localDateInput() {
  const date = new Date()
  return [date.getFullYear().toString().padStart(4, '0'), (date.getMonth() + 1).toString().padStart(2, '0'), date.getDate().toString().padStart(2, '0')].join('-')
}

function formatSlot(value: string) {
  return new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value))
}

export default function SchedulePlanner({ tasks }: { tasks: ScheduleTask[] }) {
  const [startDate, setStartDate] = useState('')
  const [today, setToday] = useState('')
  const [workdayStart, setWorkdayStart] = useState('09:00')
  const [workdayEnd, setWorkdayEnd] = useState('17:00')
  const [weekdays, setWeekdays] = useState([1, 2, 3, 4, 5])
  const [horizonDays, setHorizonDays] = useState(7)
  const [defaultMinutes, setDefaultMinutes] = useState(30)
  const [includeBacklog, setIncludeBacklog] = useState(false)
  const [plan, setPlan] = useState<SchedulePlan | null>(null)
  const [saved, setSaved] = useState<Set<string>>(new Set())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [working, setWorking] = useState(false)

  useEffect(() => { const todayValue = localDateInput(); setToday(todayValue); setStartDate(todayValue) }, [])

  function generate() {
    setError('')
    setErrors({})
    try {
      const remaining = tasks.filter(task => !saved.has(task.id))
      setPlan(buildAdaptiveSchedule(remaining, { startDate, workdayStart, workdayEnd, weekdays, horizonDays, defaultMinutes, includeBacklog, now: new Date() }))
    } catch (value) {
      setError(value instanceof Error ? value.message : 'Could not build a schedule.')
    }
  }

  async function apply(taskId: string, start: string, end: string) {
    setWorking(true)
    setErrors(current => ({ ...current, [taskId]: '' }))
    try {
      await scheduleTaskAction({ taskId, start, end })
      setSaved(current => new Set(current).add(taskId))
    } catch (value) {
      setErrors(current => ({ ...current, [taskId]: value instanceof Error ? value.message : 'Could not save this schedule.' }))
    } finally {
      setWorking(false)
    }
  }

  const scheduledCount = tasks.filter(task => task.scheduled_start && task.scheduled_end && task.status !== 'CANCELLED').length
  return <div style={{ display: 'grid', gap: 16 }}>
    <section style={panel}>
      <p style={{ marginTop: 0, lineHeight: 1.55 }}>Build a draft from open tasks, their estimates, deadlines, and existing calendar blocks. The planner uses your browser’s local time zone and does not change any task until you choose <strong>Schedule this task</strong>.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12 }}>
        <label>Start date<input aria-label="Start date" type="date" min={today || undefined} value={startDate} onChange={event => setStartDate(event.target.value)} style={{ ...control, display: 'block', width: '100%', marginTop: 6 }} /></label>
        <label>Workday starts<input aria-label="Workday starts" type="time" value={workdayStart} onChange={event => setWorkdayStart(event.target.value)} style={{ ...control, display: 'block', width: '100%', marginTop: 6 }} /></label>
        <label>Workday ends<input aria-label="Workday ends" type="time" value={workdayEnd} onChange={event => setWorkdayEnd(event.target.value)} style={{ ...control, display: 'block', width: '100%', marginTop: 6 }} /></label>
        <label>Plan length<select aria-label="Plan length" value={horizonDays} onChange={event => setHorizonDays(Number(event.target.value))} style={{ ...control, display: 'block', width: '100%', marginTop: 6 }}>{[1, 3, 5, 7, 10, 14].map(day => <option key={day} value={day}>{day} calendar days</option>)}</select></label>
        <label>Default task length<select aria-label="Default task length" value={defaultMinutes} onChange={event => setDefaultMinutes(Number(event.target.value))} style={{ ...control, display: 'block', width: '100%', marginTop: 6 }}>{[15, 30, 45, 60, 90, 120].map(minute => <option key={minute} value={minute}>{minute} minutes</option>)}</select></label>
      </div>
      <fieldset style={{ border: 0, padding: 0, margin: '14px 0' }}><legend style={{ fontWeight: 650, marginBottom: 8 }}>Workdays</legend><div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>{dayOptions.map(day => <label key={day.value} style={{ display: 'flex', alignItems: 'center', gap: 5 }}><input type="checkbox" checked={weekdays.includes(day.value)} onChange={event => setWeekdays(current => event.target.checked ? [...current, day.value] : current.filter(value => value !== day.value))} />{day.label}</label>)}</div></fieldset>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '10px 0 16px' }}><input type="checkbox" checked={includeBacklog} onChange={event => setIncludeBacklog(event.target.checked)} />Include backlog tasks</label>
      <p style={{ color: '#8b949e', fontSize: 13 }}>{scheduledCount} existing scheduled task{scheduledCount === 1 ? '' : 's'} are treated as fixed blocks. Tasks without estimates use the selected default. Parent tasks with subtasks are left out to prevent double scheduling.</p>
      {error && <p role="alert" style={{ color: '#ff7b72' }}>{error}</p>}
      <button type="button" onClick={generate} disabled={!startDate || !weekdays.length || working} style={{ background: '#7dd3fc', color: '#071018', border: 0, borderRadius: 9, padding: '10px 15px', fontWeight: 700 }}>Build schedule</button>
    </section>
    {plan && <section style={panel} aria-live="polite">
      <h2 style={{ marginTop: 0 }}>Proposed schedule</h2>
      {plan.proposals.length === 0 && <p>No tasks fit the selected work windows.</p>}
      {plan.proposals.map(proposal => <article key={proposal.taskId} style={{ borderTop: '1px solid #303640', padding: '13px 0', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
        <div style={{ flex: '1 1 230px' }}><strong>{proposal.title}</strong><div style={{ color: '#9ca3af', marginTop: 4 }}>{formatSlot(proposal.start)} – {formatSlot(proposal.end)} · {proposal.minutes} min{proposal.usesDefault ? ' · default estimate' : ''}</div>{errors[proposal.taskId] && <p role="alert" style={{ color: '#ff7b72', marginBottom: 0 }}>{errors[proposal.taskId]}</p>}</div>
        <button type="button" onClick={() => void apply(proposal.taskId, proposal.start, proposal.end)} disabled={working || saved.has(proposal.taskId)} style={{ background: saved.has(proposal.taskId) ? '#303640' : '#f4f4f5', color: saved.has(proposal.taskId) ? '#c3cbd5' : '#090a0c', border: 0, borderRadius: 8, padding: '8px 12px' }}>{saved.has(proposal.taskId) ? 'Scheduled' : 'Schedule this task'}</button>
      </article>)}
      {plan.unscheduled.length > 0 && <div style={{ marginTop: 16 }}><h3>Not scheduled</h3><ul>{plan.unscheduled.map(task => <li key={task.taskId} style={{ margin: '8px 0' }}><strong>{task.title}:</strong> {task.reason}</li>)}</ul></div>}
    </section>}
  </div>
}
