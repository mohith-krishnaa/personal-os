export type ResearchSession = {
  id: string
  user_id: string
  title: string
  query: string
  status: 'pending' | 'completed' | 'failed'
  created_at: string
  updated_at: string
}

export type ResearchSource = {
  id: string
  session_id: string
  url: string
  title: string | null
  snippet: string | null
  content: string | null
  fetched_at: string | null
  relevance_score: number | null
  created_at: string
}

export type ResearchResult = {
  id: string
  session_id: string
  answer: string | null
  citations: string[] | null
  created_at: string
}

export type CreateResearchSessionInput = {
  title: string
  query: string
}

export type ResearchSessionWithSources = ResearchSession & {
  sources: ResearchSource[]
  result?: ResearchResult
}