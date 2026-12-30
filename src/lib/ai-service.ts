import type { TaskPriority } from '@/types/task'

export type AITool = {
  name: string
  description: string
  parameters: Record<string, unknown>
}

export type AIMessage = {
  role: 'user' | 'assistant' | 'tool'
  content: string
  toolCalls?: AICall[]
}

export type AICall = {
  id: string
  name: string
  arguments: Record<string, unknown>
}

export const AI_TOOLS: AITool[] = [
  {
    name: 'create_task',
    description: 'Create a new task from a brain dump or plan',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Task title' },
        priority: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH'], description: 'Task priority' },
        estimated_minutes: { type: 'number', description: 'Estimated minutes to complete' },
        due_at: { type: 'string', description: 'ISO 8601 due date/time' },
        project_id: { type: 'string', description: 'Project ID to associate with' },
      },
      required: ['title'],
    },
  },
  {
    name: 'create_subtask',
    description: 'Create a subtask under an existing task',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Subtask title' },
        task_id: { type: 'string', description: 'Parent task ID' },
      },
      required: ['title', 'task_id'],
    },
  },
  {
    name: 'create_checklist_item',
    description: 'Add a checklist item to a task',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Checklist item title' },
        task_id: { type: 'string', description: 'Task ID' },
      },
      required: ['title', 'task_id'],
    },
  },
  {
    name: 'create_reminder',
    description: 'Create a reminder for a task',
    parameters: {
      type: 'object',
      properties: {
        task_id: { type: 'string', description: 'Task ID' },
        remind_at: { type: 'string', description: 'ISO 8601 reminder time' },
      },
      required: ['task_id', 'remind_at'],
    },
  },
]

export function getAIToolDefinitions(): string {
  return AI_TOOLS.map(t => {
    const params = JSON.stringify(t.parameters, null, 2)
    return `- ${t.name}: ${t.description}\n  Parameters: ${params}`
  }).join('\n\n')
}