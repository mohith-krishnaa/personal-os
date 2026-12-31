import { isValidTimeZone } from '@/lib/timezone'

export type InputResult<T> = { ok: true; value: T } | { ok: false; error: string }

const ok = <T>(value: T): InputResult<T> => ({ ok: true, value })
const fail = <T>(error: string): InputResult<T> => ({ ok: false, error })

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

class InputError extends Error {}

function requiredString(record: Record<string, unknown>, key: string, maxLength: number): string {
  const value = record[key]
  if (typeof value !== 'string' || !value.trim()) throw new InputError(`${key} is required.`)
  const trimmed = value.trim()
  if (trimmed.length > maxLength) throw new InputError(`${key} must be ${maxLength} characters or fewer.`)
  return trimmed
}

function optionalString(record: Record<string, unknown>, key: string, maxLength: number): string | null {
  const value = record[key]
  if (value === undefined || value === null) return null
  if (typeof value !== 'string') throw new InputError(`${key} must be a string.`)
  const trimmed = value.trim()
  if (!trimmed) return null
  if (trimmed.length > maxLength) throw new InputError(`${key} must be ${maxLength} characters or fewer.`)
  return trimmed
}

function parseWith<T>(parse: () => T): InputResult<T> {
  try {
    return ok(parse())
  } catch (error) {
    if (error instanceof InputError) return fail(error.message)
    throw error
  }
}

export type AIChatInput = {
  lastUserMessage: string
  timeZone: string
}

const CHAT_ROLES = new Set(['user', 'assistant', 'tool'])
const MAX_CHAT_MESSAGES = 50
const MAX_MESSAGE_LENGTH = 4_000

export function parseAIChatInput(value: unknown): InputResult<AIChatInput> {
  if (!isRecord(value)) return fail('Request body must be a JSON object.')
  const messages = value.messages
  if (!Array.isArray(messages) || messages.length === 0) return fail('Messages are required.')
  if (messages.length > MAX_CHAT_MESSAGES) return fail(`No more than ${MAX_CHAT_MESSAGES} messages are allowed.`)

  let lastUserMessage: string | null = null
  for (const message of messages) {
    if (!isRecord(message)) return fail('Each message must be an object.')
    if (typeof message.role !== 'string' || !CHAT_ROLES.has(message.role)) return fail('Message role is invalid.')
    if (typeof message.content !== 'string' || message.content.length > MAX_MESSAGE_LENGTH) {
      return fail(`Message content must be a string of at most ${MAX_MESSAGE_LENGTH} characters.`)
    }
    if (message.role === 'user' && message.content.trim()) lastUserMessage = message.content.trim()
  }
  if (!lastUserMessage) return fail('No user message found.')

  let timeZone = 'UTC'
  if (value.timeZone !== undefined && value.timeZone !== null) {
    if (typeof value.timeZone !== 'string' || !isValidTimeZone(value.timeZone)) {
      return fail('Timezone must be a valid IANA timezone.')
    }
    timeZone = value.timeZone.trim()
  }

  return ok({ lastUserMessage, timeZone })
}

export type AIToolName = 'create_task' | 'create_subtask' | 'create_checklist_item' | 'create_reminder'

export type AIToolCallInput = {
  name: AIToolName
  arguments: Record<string, unknown>
}

const AI_TOOL_NAMES = new Set<AIToolName>(['create_task', 'create_subtask', 'create_checklist_item', 'create_reminder'])
const TASK_PRIORITIES = new Set(['LOW', 'MEDIUM', 'HIGH'])

export function parseAIToolCall(value: unknown): InputResult<AIToolCallInput> {
  if (!isRecord(value)) return fail('Request body must be a JSON object.')
  if (typeof value.name !== 'string' || !AI_TOOL_NAMES.has(value.name as AIToolName)) return fail('Unknown tool.')
  if (!isRecord(value.arguments)) return fail('Tool arguments must be an object.')

  const name = value.name as AIToolName
  const args = value.arguments

  return parseWith(() => {
    switch (name) {
      case 'create_task': {
        const title = requiredString(args, 'title', 300)
        let priority = 'MEDIUM'
        if (args.priority !== undefined && args.priority !== null) {
          if (typeof args.priority !== 'string' || !TASK_PRIORITIES.has(args.priority)) {
            throw new InputError('Priority must be LOW, MEDIUM, or HIGH.')
          }
          priority = args.priority
        }
        let estimatedMinutes: number | null = null
        if (args.estimated_minutes !== undefined && args.estimated_minutes !== null) {
          if (typeof args.estimated_minutes !== 'number' || !Number.isFinite(args.estimated_minutes) || args.estimated_minutes <= 0 || args.estimated_minutes > 100_000) {
            throw new InputError('Estimated minutes must be greater than zero.')
          }
          estimatedMinutes = args.estimated_minutes
        }
        let dueAt: string | null = null
        if (args.due_at !== undefined && args.due_at !== null) {
          if (typeof args.due_at !== 'string' || Number.isNaN(Date.parse(args.due_at))) {
            throw new InputError('Due date is invalid.')
          }
          dueAt = new Date(args.due_at).toISOString()
        }
        const projectId = optionalString(args, 'project_id', 100)
        return { name, arguments: { title, priority, estimated_minutes: estimatedMinutes, due_at: dueAt, project_id: projectId } }
      }
      case 'create_subtask':
        return { name, arguments: { title: requiredString(args, 'title', 300), task_id: requiredString(args, 'task_id', 100) } }
      case 'create_checklist_item':
        return { name, arguments: { title: requiredString(args, 'title', 300), task_id: requiredString(args, 'task_id', 100) } }
      case 'create_reminder': {
        const taskId = requiredString(args, 'task_id', 100)
        const remindAt = requiredString(args, 'remind_at', 100)
        if (Number.isNaN(Date.parse(remindAt))) throw new InputError('Reminder time is invalid.')
        return { name, arguments: { task_id: taskId, remind_at: new Date(remindAt).toISOString() } }
      }
    }
  })
}

export type ResearchSessionInput = {
  title: string
  query: string
}

export function parseResearchSessionInput(value: unknown): InputResult<ResearchSessionInput> {
  if (!isRecord(value)) return fail('Request body must be a JSON object.')
  return parseWith(() => ({
    title: requiredString(value, 'title', 200),
    query: requiredString(value, 'query', 500),
  }))
}

export type ResearchResultInput = {
  session_id: string
  answer: string
  citations: string[]
}

const MAX_CITATIONS = 50
const MAX_CITATION_LENGTH = 2_048

export function parseResearchResultInput(value: unknown): InputResult<ResearchResultInput> {
  if (!isRecord(value)) return fail('Request body must be a JSON object.')
  return parseWith(() => {
    const sessionId = requiredString(value, 'session_id', 100)
    const answer = requiredString(value, 'answer', 50_000)
    const rawCitations = value.citations
    if (rawCitations !== undefined && rawCitations !== null && !Array.isArray(rawCitations)) {
      throw new InputError('Citations must be a list of strings.')
    }
    const citations = (rawCitations ?? []) as unknown[]
    if (citations.length > MAX_CITATIONS) throw new InputError(`No more than ${MAX_CITATIONS} citations are allowed.`)
    const normalizedCitations: string[] = []
    for (const citation of citations) {
      if (typeof citation !== 'string' || !citation.trim() || citation.trim().length > MAX_CITATION_LENGTH) {
        throw new InputError(`Each citation must be a non-empty string of at most ${MAX_CITATION_LENGTH} characters.`)
      }
      normalizedCitations.push(citation.trim())
    }
    return { session_id: sessionId, answer, citations: normalizedCitations }
  })
}
