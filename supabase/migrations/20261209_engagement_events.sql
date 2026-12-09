create table if not exists public.engagement_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  county text,
  event_type text not null,
  points integer not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.engagement_events enable row level security;

drop policy if exists engagement_events_select_own on public.engagement_events;
create policy engagement_events_select_own on public.engagement_events
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists engagement_events_insert_own on public.engagement_events;
create policy engagement_events_insert_own on public.engagement_events
  for insert to authenticated with check (auth.uid() = user_id);
