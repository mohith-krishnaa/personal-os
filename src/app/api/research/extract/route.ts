import { createClient } from '@/lib/supabase/server'
import { fetchPublicHttp } from '@/lib/safe-fetch'
import { readJsonBody } from '@/lib/request-body'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

function extractTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([^<]*)<\/title>/i)
  return match ? match[1].replace(/\s+/g, ' ').trim().slice(0, 300) : null
}

function extractMainContent(html: string): string | null {
  const withoutActiveContent = html
    .replace(/<(script|style|noscript|svg|iframe)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim()
  return withoutActiveContent ? withoutActiveContent.slice(0, 100_000) : null
}

export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const parsedBody = await readJsonBody(req, 8_192)
  if (!parsedBody.ok) return Response.json({ error: parsedBody.error }, { status: parsedBody.status })

  const url = (parsedBody.value as { url?: unknown } | null)?.url
  if (typeof url !== 'string' || !url.trim()) {
    return Response.json({ error: 'URL is required.' }, { status: 400 })
  }

  try {
    const fetched = await fetchPublicHttp(url.trim())
    const title = extractTitle(fetched.body)
    const content = extractMainContent(fetched.body)
    const snippet = content ? `${content.slice(0, 300)}${content.length > 300 ? '…' : ''}` : null

    return Response.json({ result: { url: fetched.url, title, content, snippet } })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Extraction failed.'
    const status = /invalid|allowed|limit|exceeds|must be|hostname|private|reserved/i.test(message) ? 400 : 502
    return Response.json({ error: message }, { status })
  }
}
