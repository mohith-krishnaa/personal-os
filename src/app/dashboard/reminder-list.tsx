import type { Reminder } from '@/types/reminder'

function formatDate(value: string, timeZone: string) {
  try {
    return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(new Date(value))
  } catch {
    return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(value))
  }
}

export default function ReminderList({ reminders }: { reminders: Reminder[] }) {
  return reminders.length ? <div style={{ display: 'grid', gap: 8 }}>{reminders.map(reminder => <div key={reminder.id} style={{ padding: 10, border: '1px solid #24282f', borderRadius: 10 }}><div>{formatDate(reminder.remind_at, reminder.timezone)}</div><small style={{ color: '#8b949e' }}>{reminder.timezone} · {reminder.channel}</small></div>)}</div> : <p style={{ color: '#8b949e' }}>No upcoming reminders.</p>
}
