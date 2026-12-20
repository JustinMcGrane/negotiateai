-- Review-only migration. Apply separately to the live database after Justin approves.
-- Does not change stored plans, allowances, or usage counts.

-- 1. Users may read their own profile and update non-billing fields.
--    plan, created_at, stripe_customer_id, and email stay server-controlled.
drop policy if exists "Users own profile" on profiles;

create policy "Users can read own profile"
  on profiles for select
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create or replace function protect_profile_billing_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Service role / triggers / SQL editor have no auth.uid().
  if auth.uid() is null then
    return new;
  end if;
  if new.plan is distinct from old.plan
     or new.created_at is distinct from old.created_at
     or new.stripe_customer_id is distinct from old.stripe_customer_id
     or new.email is distinct from old.email
     or new.id is distinct from old.id then
    raise exception 'protected profile columns cannot be changed by the account owner';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_billing on profiles;
create trigger profiles_protect_billing
  before update on profiles
  for each row execute function protect_profile_billing_columns();

-- 2. usage_tracking is written only by the service role / record_usage RPC.
alter table usage_tracking enable row level security;

drop policy if exists "Users can read own usage" on usage_tracking;
create policy "Users can read own usage"
  on usage_tracking for select
  using (auth.uid() = user_id);

-- 3. A reused request_id must not unlock another unpaid result.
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
  insert into usage_events (user_id, feature, period, request_id)
  values (p_user, p_feature, p_period, p_request_id)
  on conflict (user_id, feature, request_id) where request_id is not null do nothing
  returning id into v_event_id;

  if v_event_id is null then
    -- Same request_id already counted: this is a duplicate, not a new allowance.
    select count into v_used from usage_tracking
      where user_id = p_user and feature = p_feature and period = p_period;
    return query select false, coalesce(v_used, 0);
    return;
  end if;

  insert into usage_tracking as ut (user_id, feature, period, count)
  values (p_user, p_feature, p_period, 1)
  on conflict (user_id, feature, period)
  do update set count = ut.count + 1
  where ut.count < p_limit
  returning ut.count into v_used;

  if v_used is null then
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
