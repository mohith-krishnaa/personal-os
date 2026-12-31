import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeTaskInput, normalizeTaskUpdateInput } from './task-input'

test('task update normalization only keeps supported fields', () => {
  const result = normalizeTaskUpdateInput({
    title: '  Ship release ',
    priority: 'HIGH',
    estimated_minutes: 30,
    due_at: '2026-12-31T10:00:00Z',
    scheduled_start: '2026-12-31T11:00:00Z',
    scheduled_end: '2026-12-31T12:00:00Z',
    project_id: ' project-1 ',
    recurrence_rule: null,
    recurrence_until: null,
    user_id: 'attacker',
    status: 'COMPLETED',
    completed_at: '2026-12-31T00:00:00Z',
  } as Parameters<typeof normalizeTaskUpdateInput>[0])
  assert.deepEqual(result, {
    title: 'Ship release',
    priority: 'HIGH',
    estimated_minutes: 30,
    due_at: '2026-12-31T10:00:00Z',
    scheduled_start: '2026-12-31T11:00:00Z',
    scheduled_end: '2026-12-31T12:00:00Z',
    project_id: 'project-1',
    recurrence_rule: null,
    recurrence_until: null,
  })
  assert.equal('user_id' in result, false)
  assert.equal('status' in result, false)
  assert.equal('completed_at' in result, false)
})

test('task normalization defaults priority and rejects invalid scheduling fields', () => {
  assert.equal(normalizeTaskInput({ title: 'Task' }).priority, 'MEDIUM')
  assert.throws(() => normalizeTaskInput({ title: '   ' }), /title is required/)
  assert.throws(() => normalizeTaskInput({ title: 'Task', priority: 'URGENT' as never }), /priority is invalid/)
  assert.throws(() => normalizeTaskInput({ title: 'Task', due_at: 'soon' }), /Due date is invalid/)
  assert.throws(() => normalizeTaskInput({ title: 'Task', scheduled_start: 'not-a-date' }), /Scheduled start is invalid/)
  assert.throws(() => normalizeTaskInput({
    title: 'Task',
    scheduled_start: '2026-12-31T12:00:00Z',
    scheduled_end: '2026-12-31T11:00:00Z',
  }), /Scheduled end must be after/)
  assert.throws(() => normalizeTaskInput({ title: 'x'.repeat(301) }), /300 characters or fewer/)
  assert.throws(() => normalizeTaskUpdateInput({ title: 'Task', recurrence_until: 'never' }), /invalid/)
})
