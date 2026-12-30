import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

type ExtractResult = {
  url: string
  title: string | null
  content: string | null
  snippet: string | null
}

function extractTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([^<]*)<\/title>/i)
  return match ? match[1].trim() : null
}

function extractMainContent(html: string): string | null {
  // Remove script and style tags
  let cleaned = html.replace(/<script[\s\S]*?<\/script>/gi, '')
  cleaned = cleaned.replace(/<style[\s\S]*?<\/style>/gi, '')
  // Remove HTML tags
  cleaned = cleaned.replace(/<[^>]+>/g, ' ')
  // Collapse whitespace
  cleaned = cleaned.replace(/\s+/g, ' ').trim()
  return cleaned || null
}

function extractSnippet(content: string | null): string | null {
  if (!content) return null
  return content.slice(0, 300).trim() + (content.length > 300 ? '…' : '')
}

export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })

  const body = await req.json()
  const { url } = body

  if (!url || typeof url !== 'string') {
    return new Response(JSON.stringify({ error: 'URL is required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Personal OS Research Agent)' },
    })
    if (!res.ok) throw new Error(`Fetch failed: ${res.status}`)
    const html = await res.text()

    const title = extractTitle(html)
    const content = extractMainContent(html)
    const snippet = extractSnippet(content)

    const result: ExtractResult = { url, title, content, snippet }
    return new Response(JSON.stringify({ result }), {
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : 'Extraction failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }
}