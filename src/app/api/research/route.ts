import { getCurrentUser } from '@/lib/tasks'
import { LocalModelUnavailableError, generateLocalResearchResponse, listLocalModels } from '@/lib/ollama'
import { searchWikipedia, validateResearchRequest } from '@/lib/research'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const user = await getCurrentUser().catch(() => null)
  if (!user) return Response.json({ error: 'Sign in to use Research.' }, { status: 401, headers: { 'cache-control': 'no-store' } })

  try {
    const raw = await request.text()
    if (raw.length > 2_000) return Response.json({ error: 'Research request is too large.' }, { status: 413, headers: { 'cache-control': 'no-store' } })
    let body: unknown
    try { body = JSON.parse(raw) } catch { return Response.json({ error: 'Invalid research request.' }, { status: 400, headers: { 'cache-control': 'no-store' } }) }
    const { query, model } = validateResearchRequest(body)
    const models = await listLocalModels()
    if (!models.includes(model)) return Response.json({ error: 'Choose an installed local model.' }, { status: 400, headers: { 'cache-control': 'no-store' } })
    const sources = await searchWikipedia(query)
    if (!sources.length) return Response.json({ error: 'Wikipedia returned no usable sources. Try a more specific question.' }, { status: 404, headers: { 'cache-control': 'no-store' } })
    const result = await generateLocalResearchResponse(model, query, sources)
    return Response.json({ result, sources }, { headers: { 'cache-control': 'no-store' } })
  } catch (error) {
    const unavailable = error instanceof LocalModelUnavailableError
    const message = error instanceof Error ? error.message : 'Research could not be completed.'
    return Response.json({ error: message }, { status: unavailable ? 503 : 400, headers: { 'cache-control': 'no-store' } })
  }
}
