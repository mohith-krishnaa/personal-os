import { createClient } from '@/lib/supabase/server'
import type {
  ResearchSession,
  ResearchSource,
  ResearchResult,
  CreateResearchSessionInput,
  ResearchSessionWithSources,
} from '@/types/research'

export async function listResearchSessions(): Promise<ResearchSession[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { data, error } = await supabase
    .from('research_sessions')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as ResearchSession[]
}

export async function getResearchSession(id: string): Promise<ResearchSessionWithSources | null> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  const { data: session, error: sessionError } = await supabase
    .from('research_sessions')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle()
  if (sessionError) throw sessionError
  if (!session) return null

  const { data: sources, error: sourcesError } = await supabase
    .from('research_sources')
    .select('*')
    .eq('session_id', id)
    .order('relevance_score', { ascending: false, nullsFirst: false })
  if (sourcesError) throw sourcesError

  const { data: result, error: resultError } = await supabase
    .from('research_results')
    .select('*')
    .eq('session_id', id)
    .single()
  if (resultError && resultError.code !== 'PGRST116') throw resultError

  return {
    ...(session as ResearchSession),
    sources: (sources ?? []) as ResearchSource[],
    result: result as ResearchResult | undefined,
  }
}

export async function createResearchSession(input: CreateResearchSessionInput): Promise<ResearchSession> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { data, error } = await supabase
    .from('research_sessions')
    .insert({ user_id: user.id, title: input.title, query: input.query, status: 'pending' })
    .select()
    .single()
  if (error) throw error
  return data as ResearchSession
}

export async function updateResearchSessionStatus(id: string, status: 'pending' | 'completed' | 'failed'): Promise<ResearchSession> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { data, error } = await supabase
    .from('research_sessions')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', user.id)
    .select()
    .single()
  if (error) throw error
  return data as ResearchSession
}

async function assertSessionOwned(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, sessionId: string) {
  const { data, error } = await supabase
    .from('research_sessions')
    .select('id')
    .eq('id', sessionId)
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  if (!data) throw new Error('Research session not found.')
}

export async function addResearchSource(input: {
  session_id: string
  url: string
  title?: string | null
  snippet?: string | null
  content?: string | null
  relevance_score?: number | null
}): Promise<ResearchSource> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  await assertSessionOwned(supabase, user.id, input.session_id)
  const { data, error } = await supabase
    .from('research_sources')
    .insert({
      session_id: input.session_id,
      url: input.url,
      title: input.title ?? null,
      snippet: input.snippet ?? null,
      content: input.content ?? null,
      relevance_score: input.relevance_score ?? null,
    })
    .select()
    .single()
  if (error) throw error
  return data as ResearchSource
}

export async function saveResearchResult(input: {
  session_id: string
  answer: string
  citations: string[]
}): Promise<ResearchResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  await assertSessionOwned(supabase, user.id, input.session_id)
  const { data, error } = await supabase
    .from('research_results')
    .upsert({
      session_id: input.session_id,
      answer: input.answer,
      citations: input.citations,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'session_id' })
    .select()
    .single()
  if (error) throw error
  return data as ResearchResult
}

export async function deleteResearchSession(id: string): Promise<void> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  const { error } = await supabase.from('research_sessions').delete().eq('id', id).eq('user_id', user.id)
  if (error) throw error
}