-- Entitlements: atomic, idempotent usage recording and a server-side free job-application limit.
-- Safe to run more than once. Additive only: no existing data is modified or deleted.

-- 1. Audit/idempotency log for successful metered uses.
create table if not exists usage_events (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  feature text not null,
  period text not null,
  request_id text,
  created_at timestamptz not null default now()
);

-- A retried request (same request_id) can never be charged twice.
create unique index if not exists usage_events_request_uidx
  on usage_events (user_id, feature, request_id)
  where request_id is not null;

create index if not exists usage_events_user_feature_idx on usage_events (user_id, feature, created_at desc);

-- Only the service role touches this table (no policies = no access for anon/authenticated).
alter table usage_events enable row level security;

-- 2. Atomic "record one successful use". Returns ok=false when the allowance is already exhausted.
-- The conditional upsert makes concurrent requests safe: only `p_limit` of them can ever succeed.
create or replace function record_usage(
  p_user uuid,
  p_feature text,
  p_period text,
  p_limit integer,
  p_request_id text default null
) returns table (ok boolean, used integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event_id bigint;
  v_used integer;
begin
  -- Idempotency: the same request_id is only counted once.
  insert into usage_events (user_id, feature, period, request_id)
  values (p_user, p_feature, p_period, p_request_id)
  on conflict (user_id, feature, request_id) where request_id is not null do nothing
  returning id into v_event_id;

  if v_event_id is null then
    select count into v_used from usage_tracking
      where user_id = p_user and feature = p_feature and period = p_period;
    return query select true, coalesce(v_used, 0);
    return;
  end if;

  insert into usage_tracking as ut (user_id, feature, period, count)
  values (p_user, p_feature, p_period, 1)
  on conflict (user_id, feature, period)
  do update set count = ut.count + 1
  where ut.count < p_limit
  returning ut.count into v_used;

  if v_used is null then
    -- Allowance exhausted: undo the event so the log only holds real, counted uses.
    delete from usage_events where id = v_event_id;
    select count into v_used from usage_tracking
      where user_id = p_user and feature = p_feature and period = p_period;
    return query select false, coalesce(v_used, p_limit);
    return;
  end if;

  return query select true, v_used;
end;
$$;

revoke all on function record_usage(uuid, text, text, integer, text) from public, anon, authenticated;
grant execute on function record_usage(uuid, text, text, integer, text) to service_role;

-- 3. Free users may keep at most 3 job applications (Pro/elite unlimited).
-- Existing rows are never touched: users who already have more than 3 keep them and can edit/delete,
-- they just cannot add more until they remove some or upgrade.
-- Keep the number in sync with FREE_JOB_APPLICATION_LIMIT in src/lib/entitlements/policy.ts.
create or replace function enforce_free_application_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan text;
  v_count integer;
begin
  select lower(coalesce(plan, 'free')) into v_plan from profiles where id = new.user_id;
  if v_plan in ('pro', 'elite') then
    return new;
  end if;
  select count(*) into v_count from job_applications where user_id = new.user_id;
  if v_count >= 3 then
    raise exception 'free_application_limit_reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists job_applications_free_limit on job_applications;
create trigger job_applications_free_limit
  before insert on job_applications
  for each row execute function enforce_free_application_limit();
