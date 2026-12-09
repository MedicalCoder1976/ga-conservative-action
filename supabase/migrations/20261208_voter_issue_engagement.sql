create table if not exists public.voter_issue_priorities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  county text not null,
  concern_id uuid not null references public.voter_concerns(id) on delete cascade,
  rank integer not null check (rank >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, county, concern_id)
);

create table if not exists public.voter_issue_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  county text not null,
  concern_id uuid not null references public.voter_concerns(id) on delete cascade,
  feedback text not null,
  sentiment text,
  created_at timestamptz not null default now()
);

create table if not exists public.voter_issue_outreach (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  county text not null,
  concern_id uuid not null references public.voter_concerns(id) on delete cascade,
  activity_type text not null,
  contact_name text,
  feedback text,
  points integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.voter_issue_priorities enable row level security;
alter table public.voter_issue_feedback enable row level security;
alter table public.voter_issue_outreach enable row level security;

create policy "priorities_select_own" on public.voter_issue_priorities
  for select to anon, authenticated using (true);

create policy "priorities_insert_own" on public.voter_issue_priorities
  for insert to authenticated with check (auth.uid() = user_id);

create policy "priorities_update_own" on public.voter_issue_priorities
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "priorities_delete_own" on public.voter_issue_priorities
  for delete to authenticated using (auth.uid() = user_id);

create policy "feedback_select_public" on public.voter_issue_feedback
  for select to anon, authenticated using (true);

create policy "feedback_insert_own" on public.voter_issue_feedback
  for insert to authenticated with check (auth.uid() = user_id);

create policy "outreach_select_public" on public.voter_issue_outreach
  for select to anon, authenticated using (true);

create policy "outreach_insert_own" on public.voter_issue_outreach
  for insert to authenticated with check (auth.uid() = user_id);
