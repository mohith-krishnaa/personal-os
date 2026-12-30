-- Research Agent V1: Research sessions, sources, and results

create table if not exists public.research_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  query text not null,
  status text not null default 'pending' check (status in ('pending', 'completed', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint research_sessions_title_nonempty check (length(trim(title)) > 0),
  constraint research_sessions_query_nonempty check (length(trim(query)) > 0)
);

alter table public.research_sessions enable row level security;

create policy "Users can read own research sessions" on public.research_sessions for select to authenticated using (auth.uid() = user_id);
create policy "Users can create own research sessions" on public.research_sessions for insert to authenticated with check (auth.uid() = user_id);
create policy "Users can update own research sessions" on public.research_sessions for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete own research sessions" on public.research_sessions for delete to authenticated using (auth.uid() = user_id);

create index if not exists research_sessions_user_created_idx on public.research_sessions(user_id, created_at desc);

create table if not exists public.research_sources (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.research_sessions(id) on delete cascade,
  url text not null,
  title text,
  snippet text,
  content text,
  fetched_at timestamptz,
  relevance_score numeric,
  created_at timestamptz not null default now()
);

alter table public.research_sources enable row level security;

create policy "Users can read own research sources" on public.research_sources for select to authenticated using (
  auth.uid() = (select user_id from public.research_sessions where id = session_id)
);
create policy "Users can create own research sources" on public.research_sources for insert to authenticated with check (
  auth.uid() = (select user_id from public.research_sessions where id = session_id)
);
create policy "Users can update own research sources" on public.research_sources for update to authenticated using (
  auth.uid() = (select user_id from public.research_sessions where id = session_id)
) with check (
  auth.uid() = (select user_id from public.research_sessions where id = session_id)
);
create policy "Users can delete own research sources" on public.research_sources for delete to authenticated using (
  auth.uid() = (select user_id from public.research_sessions where id = session_id)
);

create index if not exists research_sources_session_idx on public.research_sources(session_id);
create index if not exists research_sources_relevance_idx on public.research_sources(relevance_score desc nulls last);

create table if not exists public.research_results (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.research_sessions(id) on delete cascade unique,
  answer text,
  citations text[] default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.research_results enable row level security;

create policy "Users can read own research results" on public.research_results for select to authenticated using (
  auth.uid() = (select user_id from public.research_sessions where id = session_id)
);
create policy "Users can manage own research results" on public.research_results for all to authenticated using (
  auth.uid() = (select user_id from public.research_sessions where id = session_id)
) with check (
  auth.uid() = (select user_id from public.research_sessions where id = session_id)
);

create index if not exists research_results_session_idx on public.research_results(session_id);