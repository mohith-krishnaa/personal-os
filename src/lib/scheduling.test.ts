import test from 'node:test'
import assert from 'node:assert/strict'
import { buildAdaptiveSchedule, validateScheduleWrite, type ScheduleTask } from './scheduling'

const base = (overrides: Partial<ScheduleTask> = {}): ScheduleTask => ({
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Write report', status: 'TODO', priority: 'MEDIUM', due_at: null,
  scheduled_start: null, scheduled_end: null, estimated_minutes: 60,
  created_at: '2026-01-01T00:00:00.000Z', parent_task_id: null,
  ...overrides,
})
const localISO = (day: number, hour: number, minute = 0) => new Date(2026, 0, day, hour, minute).toISOString()

const options = {
  startDate: '2026-01-05', workdayStart: '09:00', workdayEnd: '12:00',
  weekdays: [1, 2, 3, 4, 5], horizonDays: 3, defaultMinutes: 30,
  includeBacklog: false, now: new Date(2026, 0, 5, 8),
}

test('planner assigns unscheduled work in local work windows and applies the configured default estimate', () => {
  const plan = buildAdaptiveSchedule([
    base(),
    base({ id: '22222222-2222-4222-8222-222222222222', title: 'Unestimated', estimated_minutes: null }),
  ], options)
  assert.equal(plan.proposals.length, 2)
  assert.equal(plan.proposals[0].start, localISO(5, 9))
  assert.equal(plan.proposals[1].start, localISO(5, 10))
  assert.equal(plan.proposals[1].usesDefault, true)
})

test('planner preserves existing scheduled blocks and avoids parent duplication', () => {
  const plan = buildAdaptiveSchedule([
    base({ scheduled_start: localISO(5, 9), scheduled_end: localISO(5, 10) }),
    base({ id: '22222222-2222-4222-8222-222222222222', title: 'Subtask', parent_task_id: '33333333-3333-4333-8333-333333333333' }),
    base({ id: '33333333-3333-4333-8333-333333333333', title: 'Parent' }),
  ], options)
  assert.equal(plan.proposals[0].taskId, '22222222-2222-4222-8222-222222222222')
  assert.equal(plan.proposals[0].start, localISO(5, 10))
  assert.match(plan.unscheduled.find(task => task.taskId.startsWith('3333'))?.reason ?? '', /subtasks/)
})

test('planner respects deadlines, weekdays, backlog choice, and the current local time', () => {
  const plan = buildAdaptiveSchedule([
    base({ id: '22222222-2222-4222-8222-222222222222', due_at: localISO(5, 9, 30) }),
    base({ id: '33333333-3333-4333-8333-333333333333', title: 'Backlog', status: 'BACKLOG' }),
    base({ id: '44444444-4444-4444-8444-444444444444', title: 'Overdue', due_at: localISO(4, 10) }),
  ], { ...options, workdayStart: '09:00', workdayEnd: '10:00', weekdays: [1], horizonDays: 1 })
  assert.equal(plan.proposals.length, 0)
  assert.equal(plan.unscheduled.some(task => task.title === 'Backlog'), false)
  assert.match(plan.unscheduled.find(task => task.title === 'Overdue')?.reason ?? '', /passed/)
  assert.match(plan.unscheduled.find(task => task.taskId === '22222222-2222-4222-8222-222222222222')?.reason ?? '', /No available/)
})

test('planner gives finite deadlines precedence over tasks with no deadline', () => {
  const plan = buildAdaptiveSchedule([
    base({ id: '22222222-2222-4222-8222-222222222222', title: 'No deadline', priority: 'HIGH' }),
    base({ id: '33333333-3333-4333-8333-333333333333', title: 'Due soon', priority: 'LOW', due_at: localISO(5, 11) }),
  ], options)
  assert.equal(plan.proposals[0].title, 'Due soon')
  assert.equal(plan.proposals[1].title, 'No deadline')
})
test('planner rejects invalid options and write input', () => {
  assert.throws(() => buildAdaptiveSchedule([], { ...options, workdayEnd: '08:00' }), /valid date/)
  assert.throws(() => validateScheduleWrite({ taskId: 'not-a-uuid', start: 'bad', end: 'bad' }), /valid task/)
  assert.equal(validateScheduleWrite({
    taskId: '11111111-1111-4111-8111-111111111111',
    start: localISO(5, 9),
    end: localISO(5, 10),
  }).durationMinutes, 60)
})
