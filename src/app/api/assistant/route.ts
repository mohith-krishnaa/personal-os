import { NextResponse } from 'next/server'
import { validateAssistantRequest, type AssistantContextTask } from '@/lib/assistant'
import { LocalModelUnavailableError, listLocalModels, generateLocalAssistantResponse } from '@/lib/ollama'
import { getCurrentUser, listTasks } from '@/lib/tasks'

export const dynamic = 'force-dynamic'

export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Sign in to use the assistant.' }, { status: 401 })
  try {
    const models = await listLocalModels()
    return NextResponse.json({ models }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const message = error instanceof LocalModelUnavailableError ? error.message : 'Could not connect to the local model.'
    return NextResponse.json({ error: message }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Sign in to use the assistant.' }, { status: 401 })
  let body: unknown
  try {
    const raw = await request.text()
    if (raw.length > 16_000) return NextResponse.json({ error: 'Assistant request is too large.' }, { status: 413 })
    body = JSON.parse(raw)
  } catch {
    return NextResponse.json({ error: 'Send a valid JSON request.' }, { status: 400 })
  }

  let input: ReturnType<typeof validateAssistantRequest>
  try {
    input = validateAssistantRequest(body)
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Invalid assistant request.' }, { status: 400 })
  }

  try {
    const models = await listLocalModels()
    if (!models.includes(input.model)) return NextResponse.json({ error: 'Choose an installed local model.' }, { status: 400 })
    const allTasks = await listTasks()
    const openTasks = allTasks.filter(task => !['COMPLETED', 'CANCELLED'].includes(task.status))
    const selected = input.mode === 'breakdown' ? allTasks.find(task => task.id === input.taskId) : null
    if (input.mode === 'breakdown' && !selected) return NextResponse.json({ error: 'That task could not be found in your account.' }, { status: 404 })

    const contextTasks: AssistantContextTask[] = (input.mode === 'briefing' ? openTasks : openTasks.slice(0, 30)).slice(0, 60).map(task => ({
      id: task.id,
      title: task.title.slice(0, 200),
      status: task.status,
      priority: task.priority,
      due_at: task.due_at,
      estimated_minutes: task.estimated_minutes,
    }))
    const selectedTask: AssistantContextTask | null = selected ? {
      id: selected.id,
      title: selected.title.slice(0, 200),
      status: selected.status,
      priority: selected.priority,
      due_at: selected.due_at,
      estimated_minutes: selected.estimated_minutes,
    } : null
    const result = await generateLocalAssistantResponse(input.model, input.mode, input.text, selectedTask, contextTasks)
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const message = error instanceof LocalModelUnavailableError ? error.message : error instanceof Error ? error.message : 'The assistant could not complete the request.'
    return NextResponse.json({ error: message }, { status: error instanceof LocalModelUnavailableError ? 503 : 500, headers: { 'Cache-Control': 'no-store' } })
  }
}
