import assert from 'node:assert/strict'
import test from 'node:test'
import { parseAIMessage, parseReminderInstant } from './ai-command'

const tasks = [{ id: 'task-1', title: 'Quarterly report' }]
const now = new Date('2026-12-31T10:00:00Z') // 15:30 in Asia/Kolkata, 05:00 in America/New_York

test('reminder phrases convert wall-clock time using the selected timezone', () => {
  assert.equal(parseReminderInstant('5pm', now, 'Asia/Kolkata')?.toISOString(), '2026-12-31T11:30:00.000Z')
  assert.equal(parseReminderInstant('5pm', now, 'America/New_York')?.toISOString(), '2026-12-31T22:00:00.000Z')
  assert.equal(parseReminderInstant('tomorrow at 9am', now, 'Asia/Kolkata')?.toISOString(), '2027-01-01T03:30:00.000Z')
  assert.equal(parseReminderInstant('17:45', now, 'UTC')?.toISOString(), '2026-12-31T17:45:00.000Z')
})

test('relative reminder phrases and elapsed times are handled deterministically', () => {
  assert.equal(parseReminderInstant('in 30 minutes', now, 'Asia/Kolkata')?.toISOString(), '2026-12-31T10:30:00.000Z')
  assert.equal(parseReminderInstant('2pm', now, 'Asia/Kolkata')?.toISOString(), '2027-01-01T08:30:00.000Z')
  assert.equal(parseReminderInstant('today at 2pm', now, 'Asia/Kolkata'), null)
  assert.equal(parseReminderInstant('sometime soon', now, 'Asia/Kolkata'), null)
  assert.equal(parseReminderInstant('in 0 minutes', now, 'Asia/Kolkata'), null)
})

test('remind commands create a future reminder instead of using the current instant', () => {
  const result = parseAIMessage('Remind me about quarterly report at 5pm', tasks, now, 'Asia/Kolkata')
  assert.equal(result.toolCalls.length, 1)
  assert.equal(result.toolCalls[0].name, 'create_reminder')
  assert.equal(result.toolCalls[0].arguments.remind_at, '2026-12-31T11:30:00.000Z')
})

test('unparseable reminder times do not create a reminder tool call', () => {
  const result = parseAIMessage('Remind me about quarterly report at whenever', tasks, now, 'Asia/Kolkata')
  assert.equal(result.toolCalls.length, 0)
  assert.match(result.content, /couldn't understand the reminder time/)
})

test('task creation derives due dates in the selected timezone and keeps priority', () => {
  const result = parseAIMessage('Create urgent task Review budget due tomorrow', [], now, 'Asia/Kolkata')
  assert.equal(result.toolCalls.length, 1)
  assert.equal(result.toolCalls[0].arguments.priority, 'HIGH')
  assert.equal(result.toolCalls[0].arguments.due_at, '2027-01-01T03:30:00.000Z')
})

test('task breakdown creates subtask and checklist calls for a matched task', () => {
  const result = parseAIMessage('Break down quarterly report', tasks, now, 'UTC')
  assert.deepEqual(result.toolCalls.map(call => call.name), ['create_subtask', 'create_checklist_item', 'create_checklist_item'])
  assert.ok(result.toolCalls.every(call => call.arguments.task_id === 'task-1'))
})

test('unknown tasks do not produce tool calls', () => {
  assert.equal(parseAIMessage('Remind me about taxes at 5pm', tasks, now, 'UTC').toolCalls.length, 0)
  assert.equal(parseAIMessage('Break down taxes', tasks, now, 'UTC').toolCalls.length, 0)
})
