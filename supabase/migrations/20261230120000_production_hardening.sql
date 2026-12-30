-- Production hardening: ensure organization links cannot cross user ownership
-- boundaries, and make the task -> project schema explicit for existing installs.

alter table public.tasks add column if not exists project_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.tasks'::regclass
      and conname = 'tasks_project_id_fkey'
  ) then
    alter table public.tasks
      add constraint tasks_project_id_fkey
      foreign key (project_id) references public.projects(id) on delete set null;
  end if;
end
$$;

create index if not exists tasks_project_id_idx
  on public.tasks(project_id) where project_id is not null;
create index if not exists checklists_user_created_idx
  on public.checklists(user_id, created_at desc);

-- This is the expression-based equivalent of the invalid table-level UNIQUE
-- expression in the original Organization V1 migration.
create unique index if not exists tags_user_name_unique_idx
  on public.tags(user_id, lower(name));

create or replace function public.validate_task_project_owner()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  project_owner uuid;
begin
  if new.project_id is null then
    return new;
  end if;

  select p.user_id into project_owner
  from public.projects p
  where p.id = new.project_id;

  if project_owner is null or project_owner <> new.user_id then
    raise exception 'Task project must belong to the same user.' using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists tasks_project_owner_guard on public.tasks;
create trigger tasks_project_owner_guard
  before insert or update of project_id, user_id on public.tasks
  for each row execute function public.validate_task_project_owner();

create or replace function public.validate_owned_task_child()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  task_owner uuid;
begin
  if new.task_id is null then
    return new;
  end if;

  select t.user_id into task_owner
  from public.tasks t
  where t.id = new.task_id;

  if task_owner is null or task_owner <> new.user_id then
    raise exception 'Linked task must belong to the same user.' using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists subtasks_task_owner_guard on public.subtasks;
create trigger subtasks_task_owner_guard
  before insert or update of task_id, user_id on public.subtasks
  for each row execute function public.validate_owned_task_child();

drop trigger if exists checklists_task_owner_guard on public.checklists;
create trigger checklists_task_owner_guard
  before insert or update of task_id, user_id on public.checklists
  for each row execute function public.validate_owned_task_child();

-- Retain defense in depth in RLS as well as the database trigger.
drop policy if exists "Users can create own subtasks" on public.subtasks;
create policy "Users can create own subtasks" on public.subtasks
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and (task_id is null or exists (
      select 1 from public.tasks t where t.id = task_id and t.user_id = auth.uid()
    ))
  );
drop policy if exists "Users can update own subtasks" on public.subtasks;
create policy "Users can update own subtasks" on public.subtasks
  for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (task_id is null or exists (
      select 1 from public.tasks t where t.id = task_id and t.user_id = auth.uid()
    ))
  );

drop policy if exists "Users can create own checklists" on public.checklists;
create policy "Users can create own checklists" on public.checklists
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.tasks t where t.id = task_id and t.user_id = auth.uid())
  );
drop policy if exists "Users can update own checklists" on public.checklists;
create policy "Users can update own checklists" on public.checklists
  for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.tasks t where t.id = task_id and t.user_id = auth.uid())
  );

create or replace function public.validate_owned_task_tag()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  task_owner uuid;
  tag_owner uuid;
begin
  select t.user_id into task_owner from public.tasks t where t.id = new.task_id;
  select g.user_id into tag_owner from public.tags g where g.id = new.tag_id;

  if task_owner is null or tag_owner is null or task_owner <> tag_owner then
    raise exception 'Task and tag must belong to the same user.' using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists task_tags_owner_guard on public.task_tags;
create trigger task_tags_owner_guard
  before insert or update of task_id, tag_id on public.task_tags
  for each row execute function public.validate_owned_task_tag();

drop policy if exists "Users can read own task tags" on public.task_tags;
drop policy if exists "Users can manage own task tags" on public.task_tags;
create policy "Users can read own task tags" on public.task_tags
  for select to authenticated
  using (
    exists (select 1 from public.tasks t where t.id = task_id and t.user_id = auth.uid())
    and exists (select 1 from public.tags g where g.id = tag_id and g.user_id = auth.uid())
  );
create policy "Users can manage own task tags" on public.task_tags
  for all to authenticated
  using (
    exists (select 1 from public.tasks t where t.id = task_id and t.user_id = auth.uid())
    and exists (select 1 from public.tags g where g.id = tag_id and g.user_id = auth.uid())
  )
  with check (
    exists (select 1 from public.tasks t where t.id = task_id and t.user_id = auth.uid())
    and exists (select 1 from public.tags g where g.id = tag_id and g.user_id = auth.uid())
  );

-- Drop the redundant non-unique session index: the UNIQUE constraint already
-- creates an index for research_results.session_id.
drop index if exists public.research_results_session_idx;
