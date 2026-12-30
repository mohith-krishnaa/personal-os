-- Organization V1: Projects, Subtasks, Checklists, Notes, and Tags

-- Projects table
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  color text default '#3b82f6',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_title_nonempty check (length(trim(title)) > 0)
);

alter table public.projects enable row level security;

create policy "Users can read own projects" on public.projects for select to authenticated using (auth.uid() = user_id);
create policy "Users can create own projects" on public.projects for insert to authenticated with check (auth.uid() = user_id);
create policy "Users can update own projects" on public.projects for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete own projects" on public.projects for delete to authenticated using (auth.uid() = user_id);

-- Existing application task table is the task source of truth.
alter table public.tasks add column if not exists project_id uuid references public.projects(id) on delete set null;
create index if not exists tasks_project_id_idx on public.tasks(project_id) where project_id is not null;

-- Subtasks table (independent subtasks, optionally linked to a task)
create table if not exists public.subtasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete cascade,
  title text not null,
  completed boolean not null default false,
  order_index integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint subtasks_title_nonempty check (length(trim(title)) > 0)
);

alter table public.subtasks enable row level security;

create policy "Users can read own subtasks" on public.subtasks for select to authenticated using (auth.uid() = user_id);
create policy "Users can create own subtasks" on public.subtasks for insert to authenticated with check (auth.uid() = user_id);
create policy "Users can update own subtasks" on public.subtasks for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete own subtasks" on public.subtasks for delete to authenticated using (auth.uid() = user_id);

-- Checklist items (attached to tasks)
create table if not exists public.checklists (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  completed boolean not null default false,
  order_index integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint checklists_title_nonempty check (length(trim(title)) > 0)
);

alter table public.checklists enable row level security;

create policy "Users can read own checklists" on public.checklists for select to authenticated using (auth.uid() = user_id);
create policy "Users can create own checklists" on public.checklists for insert to authenticated with check (auth.uid() = user_id);
create policy "Users can update own checklists" on public.checklists for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete own checklists" on public.checklists for delete to authenticated using (auth.uid() = user_id);

-- Notes table
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text,
  content text not null,
  is_public boolean not null default false,
  tags text[] default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notes_title_nonempty check (title is null or length(trim(title)) > 0)
);

alter table public.notes enable row level security;

create policy "Users can read own notes" on public.notes for select to authenticated using (auth.uid() = user_id);
create policy "Users can create own notes" on public.notes for insert to authenticated with check (auth.uid() = user_id);
create policy "Users can update own notes" on public.notes for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete own notes" on public.notes for delete to authenticated using (auth.uid() = user_id);

-- Tags table (shared tag definitions)
create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text default '#6b7280',
  created_at timestamptz not null default now(),
  constraint tags_name_nonempty check (length(trim(name)) > 0)
);

create unique index if not exists tags_user_name_unique_idx on public.tags(user_id, lower(name));

alter table public.tags enable row level security;

create policy "Users can read own tags" on public.tags for select to authenticated using (auth.uid() = user_id);
create policy "Users can create own tags" on public.tags for insert to authenticated with check (auth.uid() = user_id);
create policy "Users can update own tags" on public.tags for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete own tags" on public.tags for delete to authenticated using (auth.uid() = user_id);

-- Task_tags junction table (many-to-many between tasks and tags)
create table if not exists public.task_tags (
  task_id uuid not null references public.tasks(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (task_id, tag_id)
);

alter table public.task_tags enable row level security;

create policy "Users can read own task tags" on public.task_tags for select to authenticated using (exists (select 1 from public.tasks t where t.id = task_id and t.user_id = auth.uid()));
create policy "Users can manage own task tags" on public.task_tags for all to authenticated using (exists (select 1 from public.tasks t where t.id = task_id and t.user_id = auth.uid())) with check (exists (select 1 from public.tasks t where t.id = task_id and t.user_id = auth.uid()));

-- Indexes for performance
create index if not exists projects_user_created_idx on public.projects(user_id, created_at desc);
create index if not exists subtasks_task_order_idx on public.subtasks(task_id, order_index);
create index if not exists subtasks_user_created_idx on public.subtasks(user_id, created_at desc);
create index if not exists checklists_task_order_idx on public.checklists(task_id, order_index);
create index if not exists notes_user_created_idx on public.notes(user_id, created_at desc);
-- The unique index above also serves owner-scoped tag name lookups.
create index if not exists task_tags_task_idx on public.task_tags(task_id);
create index if not exists task_tags_tag_idx on public.task_tags(tag_id);