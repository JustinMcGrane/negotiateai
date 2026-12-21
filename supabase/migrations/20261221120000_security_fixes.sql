-- Security fixes from the December 2026 review. Safe to run more than once.
-- Each step is skipped if its table or function does not exist in this database.
-- The service role bypasses RLS, so server code using createServiceClient() is unaffected by any of this.

-- 1. tool_results: the "Service role can manage tool results" policy had no TO role, so it applied to
-- anon and authenticated too and let anyone read or write every user's tool results.
-- src/lib/tool-results.ts writes with the service client, which does not need a policy.
-- "Users can read own tool results" (select, auth.uid() = user_id) stays.
do $$
begin
  if to_regclass('public.tool_results') is not null then
    drop policy if exists "Service role can manage tool results" on public.tool_results;
  end if;
end
$$;

-- 2. sarah_memory: RLS was never enabled, so anon/authenticated could read and write every row.
-- The app only touches it with the service client; users may read their own row, nothing more.
do $$
begin
  if to_regclass('public.sarah_memory') is not null then
    alter table public.sarah_memory enable row level security;
    drop policy if exists "Users can read own sarah memory" on public.sarah_memory;
    create policy "Users can read own sarah memory"
      on public.sarah_memory for select
      to authenticated
      using (auth.uid() = user_id);
  end if;
end
$$;

-- 3. notifications: "Service role can insert notifications" had no TO role, so any signed-in or
-- anonymous caller could insert notifications for any user. No app code inserts notifications with a
-- user/anon client, and the service role does not need a policy.
do $$
begin
  if to_regclass('public.notifications') is not null then
    drop policy if exists "Service role can insert notifications" on public.notifications;
  end if;
end
$$;

-- 4. increment_sessions_used(user_id) is SECURITY DEFINER and was callable over RPC by anyone with any id.
-- It is only called from src/app/api/debrief/route.ts with the service client.
do $$
begin
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'increment_sessions_used'
      and pg_get_function_identity_arguments(p.oid) = 'user_id uuid'
  ) then
    alter function public.increment_sessions_used(uuid) set search_path = public;
    revoke execute on function public.increment_sessions_used(uuid) from public, anon, authenticated;
    grant execute on function public.increment_sessions_used(uuid) to service_role;
  end if;
end
$$;

-- 5. Report what was found, so you can see which tables exist and are protected.
select c.relname as table_name, c.relrowsecurity as rls_on
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('tool_results', 'sarah_memory', 'notifications');
