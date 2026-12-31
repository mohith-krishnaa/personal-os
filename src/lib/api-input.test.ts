import assert from 'node:assert/strict'
import test from 'node:test'
import {
  parseAIChatInput,
  parseAIToolCall,
  parseResearchResultInput,
  parseResearchSessionInput,
} from './api-input'

test('accepts a valid chat body and keeps the last user message and timezone', () => {
  const result = parseAIChatInput({
    messages: [
      { role: 'user', content: 'first' },
      { role: 'assistant', content: 'reply' },
      { role: 'user', content: '  create task Plan week  ' },
    ],
    timeZone: 'Asia/Kolkata',
  })
  assert.deepEqual(result, { ok: true, value: { lastUserMessage: 'create task Plan week', timeZone: 'Asia/Kolkata' } })
})

test('chat validation rejects malformed messages and invalid timezones', () => {
  assert.equal(parseAIChatInput(null).ok, false)
  assert.equal(parseAIChatInput({ messages: [] }).ok, false)
  assert.equal(parseAIChatInput({ messages: [{ role: 'user', content: 'ok' }, { role: 'system', content: 'x' }] }).ok, false)
  assert.equal(parseAIChatInput({ messages: [{ role: 'user', content: 'x'.repeat(4001) }] }).ok, false)
  assert.equal(parseAIChatInput({ messages: [{ role: 'user', content: 'hi' }], timeZone: 'Mars/Olympus' }).ok, false)
  assert.equal(parseAIChatInput({ messages: Array.from({ length: 51 }, () => ({ role: 'user', content: 'hi' })) }).ok, false)
})

test('tool-call validation normalizes create_task arguments', () => {
  const result = parseAIToolCall({
    name: 'create_task',
    arguments: { title: '  Plan week ', priority: 'HIGH', estimated_minutes: 45, due_at: '2026-12-31T10:00:00+05:30', project_id: '  ' },
  })
  assert.deepEqual(result, {
    ok: true,
    value: {
      name: 'create_task',
      arguments: {
        title: 'Plan week',
        priority: 'HIGH',
        estimated_minutes: 45,
        due_at: '2026-12-31T04:30:00.000Z',
        project_id: null,
      },
    },
  })
})

test('tool-call validation rejects unknown tools and invalid arguments', () => {
  assert.equal(parseAIToolCall({ name: 'drop_table', arguments: {} }).ok, false)
  assert.equal(parseAIToolCall({ name: 'create_task', arguments: null }).ok, false)
  assert.equal(parseAIToolCall({ name: 'create_task', arguments: { title: 'x', priority: 'URGENT' } }).ok, false)
  assert.equal(parseAIToolCall({ name: 'create_task', arguments: { title: 'x', estimated_minutes: -5 } }).ok, false)
  assert.equal(parseAIToolCall({ name: 'create_task', arguments: { title: 'x', due_at: 'not-a-date' } }).ok, false)
  assert.equal(parseAIToolCall({ name: 'create_reminder', arguments: { task_id: 't1', remind_at: 'someday' } }).ok, false)
})

test('research session validation enforces required bounded string fields', () => {
  assert.deepEqual(parseResearchSessionInput({ title: '  Topic ', query: ' question ' }), {
    ok: true,
    value: { title: 'Topic', query: 'question' },
  })
  assert.equal(parseResearchSessionInput({ title: 'x'.repeat(201), query: 'q' }).ok, false)
  assert.equal(parseResearchSessionInput({ title: 'x', query: 'q'.repeat(501) }).ok, false)
  assert.equal(parseResearchSessionInput({ title: '   ', query: 'q' }).ok, false)
})

test('research result validation bounds answer and citations', () => {
  assert.deepEqual(parseResearchResultInput({ session_id: 's1', answer: ' Answer ' }), {
    ok: true,
    value: { session_id: 's1', answer: 'Answer', citations: [] },
  })
  assert.deepEqual(parseResearchResultInput({ session_id: 's1', answer: 'a', citations: [' https://example.com '] }), {
    ok: true,
    value: { session_id: 's1', answer: 'a', citations: ['https://example.com'] },
  })
  assert.equal(parseResearchResultInput({ session_id: 's1', answer: 'a', citations: 'https://example.com' }).ok, false)
  assert.equal(parseResearchResultInput({ session_id: 's1', answer: 'a', citations: [''] }).ok, false)
  assert.equal(parseResearchResultInput({ session_id: 's1', answer: 'a', citations: Array.from({ length: 51 }, () => 'https://example.com') }).ok, false)
  assert.equal(parseResearchResultInput({ session_id: 's1', answer: 'a'.repeat(50_001) }).ok, false)
})
