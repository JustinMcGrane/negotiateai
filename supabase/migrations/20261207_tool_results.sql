create table if not exists tool_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tool text not null,
  summary text not null,
  data jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  unique (user_id, tool)
);

alter table tool_results enable row level security;

create policy "Users can read own tool results"
  on tool_results for select
  using (auth.uid() = user_id);

create policy "Service role can manage tool results"
  on tool_results for all
  using (true)
  with check (true);

create index tool_results_user_id_idx on tool_results(user_id);
