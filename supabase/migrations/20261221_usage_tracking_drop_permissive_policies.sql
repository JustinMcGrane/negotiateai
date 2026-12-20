-- Remove legacy permissive policies on usage_tracking that allowed anon/authenticated
-- callers to read or mutate usage rows. service_role bypasses RLS and record_usage()
-- is SECURITY DEFINER owned by postgres.
drop policy if exists "Service role manages usage" on public.usage_tracking;
drop policy if exists "users can manage own usage" on public.usage_tracking;

-- Defense in depth: revoke direct write privileges from client roles on usage_tracking.
revoke insert, update, delete, truncate on public.usage_tracking from anon, authenticated;
