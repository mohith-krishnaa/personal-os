import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

type SearchResult = {
  url: string
  title: string
  snippet: string
}

function duckDuckGoHtml(query: string): Promise<SearchResult[]> {
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`
  return fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Personal OS Research Agent)' },
  })
    .then(async (res) => {
      if (!res.ok) throw new Error(`Search failed: ${res.status}`)
      const html = await res.text()
      return parseDuckDuckGoResults(html)
    })
}

function parseDuckDuckGoResults(html: string): SearchResult[] {
  const results: SearchResult[] = []
  // Simple regex-based parsing for DuckDuckGo HTML results
  const resultRegex = /<a rel="nofollow" class="result__a" href="([^"]+)">([^<]+)<\/a>[\s\S]*?<a class="result__snippet"[^>]*>([^<]*)<\/a>/gi
  let match
  while ((match = resultRegex.exec(html)) !== null && results.length < 10) {
    results.push({
      url: match[1],
      title: match[2].trim(),
      snippet: match[3].trim(),
    })
  }
  return results
}

export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })

  const body = await req.json()
  const { query } = body

  if (!query || typeof query !== 'string') {
    return new Response(JSON.stringify({ error: 'Query is required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  try {
    const results = await duckDuckGoGoSearch(query)
    return new Response(JSON.stringify({ results }), {
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : 'Search failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }
}

async function duckDuckGoGoSearch(query: string): Promise<SearchResult[]> {
  // Try DuckDuckGo HTML endpoint
  try {
    return await duckDuckGoHtml(query)
  } catch {
    // If search fails, return empty results with a clear error
    throw new Error('Web search is currently unavailable. Please check your network connection.')
  }
}