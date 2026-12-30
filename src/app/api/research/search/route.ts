import { createClient } from '@/lib/supabase/server'
import { fetchPublicHttp } from '@/lib/safe-fetch'
import { readJsonBody } from '@/lib/request-body'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

type SearchResult = { url: string; title: string; snippet: string }

function decodeHtml(value: string) {
  return value
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
}

function parseDuckDuckGoResults(html: string): SearchResult[] {
  const results: SearchResult[] = []
  const resultRegex = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>/gi
  let match: RegExpExecArray | null
  while ((match = resultRegex.exec(html)) !== null && results.length < 10) {
    const title = decodeHtml(match[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
    const snippet = decodeHtml(match[3].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
    let resultUrl: string
    try {
      const link = new URL(decodeHtml(match[1]), 'https://html.duckduckgo.com')
      const redirectTarget = link.searchParams.get('uddg')
      resultUrl = redirectTarget ? new URL(redirectTarget).toString() : link.toString()
      const parsed = new URL(resultUrl)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue
    } catch {
      continue
    }
    if (title && resultUrl) results.push({ url: resultUrl, title: title.slice(0, 300), snippet: snippet.slice(0, 600) })
  }
  return results
}

export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const parsedBody = await readJsonBody(req, 8_192)
  if (!parsedBody.ok) return Response.json({ error: parsedBody.error }, { status: parsedBody.status })

  const query = (parsedBody.value as { query?: unknown } | null)?.query
  if (typeof query !== 'string' || !query.trim()) {
    return Response.json({ error: 'Query is required.' }, { status: 400 })
  }
  if (query.length > 300) return Response.json({ error: 'Query must be 300 characters or fewer.' }, { status: 400 })

  try {
    const target = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query.trim())}`
    const fetched = await fetchPublicHttp(target)
    return Response.json({ results: parseDuckDuckGoResults(fetched.body) })
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : 'Search unavailable.' }, { status: 502 })
  }
}
