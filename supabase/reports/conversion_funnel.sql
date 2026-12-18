-- Hayven conversion reports. READ-ONLY: every statement below is a SELECT. Run in the Supabase SQL editor.
-- Edit the `internal_accounts` list first so your own test accounts do not distort the numbers.
-- Notes:
--  * Page views, paywall views and checkout steps live in PostHog (see docs/conversion-reporting.md).
--  * This file covers everything that can be derived from the database: signups, onboarding, activation, paid conversion,
--    usage by feature, and retention. A user counts as paid if their plan is pro or elite.

-- ---------------------------------------------------------------------------------------------
-- 0. Cohort: real users only (excludes the internal accounts you list here).
-- ---------------------------------------------------------------------------------------------
create temp view cohort as
select p.id, p.email, p.plan, p.created_at, p.onboarding_completed,
       coalesce(p.acquisition_intent, 'unknown') as intent,
       coalesce(p.acquisition_source, 'unknown') as source,
       p.primary_goal
from profiles p
where lower(coalesce(p.email, '')) not in (
        -- internal_accounts: add emails to exclude, lowercase
        'jmcgrane6@gmail.com'
      )
  and coalesce(p.email, '') not ilike '%@gethayven.com';

-- ---------------------------------------------------------------------------------------------
-- 1. Overall funnel: signup -> onboarding -> activation -> paid
--    "Activated" = the user got a first real result (a resume analysis, cover letter, comp result, practice, or a saved resume/application).
-- ---------------------------------------------------------------------------------------------
with activated as (
  select distinct user_id from usage_tracking where count > 0
  union select distinct user_id from tool_results
  union select distinct user_id from resumes
  union select distinct user_id from job_applications
)
select
  count(*)                                                            as signups,
  count(*) filter (where c.onboarding_completed is true)              as onboarding_completed,
  count(*) filter (where a.user_id is not null)                       as activated,
  count(*) filter (where c.plan in ('pro','elite'))                   as paid,
  round(100.0 * count(*) filter (where c.onboarding_completed is true) / nullif(count(*), 0), 1) as pct_onboarded,
  round(100.0 * count(*) filter (where a.user_id is not null)         / nullif(count(*), 0), 1) as pct_activated,
  round(100.0 * count(*) filter (where c.plan in ('pro','elite'))     / nullif(count(*), 0), 1) as pct_paid
from cohort c left join activated a on a.user_id = c.id;

-- ---------------------------------------------------------------------------------------------
-- 2. Conversion by acquisition intent (the reason the visitor came: resume, job_tracker, salary, ...)
-- ---------------------------------------------------------------------------------------------
with activated as (
  select distinct user_id from usage_tracking where count > 0
  union select distinct user_id from tool_results
  union select distinct user_id from resumes
  union select distinct user_id from job_applications
)
select c.intent,
       count(*)                                           as signups,
       count(*) filter (where c.onboarding_completed is true) as onboarded,
       count(*) filter (where a.user_id is not null)      as activated,
       count(*) filter (where c.plan in ('pro','elite'))  as paid
from cohort c left join activated a on a.user_id = c.id
group by c.intent
order by signups desc;

-- ---------------------------------------------------------------------------------------------
-- 3. Conversion by traffic source
-- ---------------------------------------------------------------------------------------------
select c.source,
       count(*)                                          as signups,
       count(*) filter (where c.plan in ('pro','elite')) as paid
from cohort c
group by c.source
order by signups desc;

-- ---------------------------------------------------------------------------------------------
-- 4. Usage by feature (successful, counted uses only) and how many people hit their free limit
-- ---------------------------------------------------------------------------------------------
select e.feature,
       count(*)                  as successful_uses,
       count(distinct e.user_id) as distinct_users
from usage_events e join cohort c on c.id = e.user_id
group by e.feature
order by successful_uses desc;

-- Users who used up a free allowance (a candidate group for upgrade messaging).
select t.feature, count(distinct t.user_id) as users_at_or_over_limit
from usage_tracking t join cohort c on c.id = t.user_id
where c.plan not in ('pro','elite')
  and ((t.feature = 'recruiter'     and t.count >= 5)
    or (t.feature = 'resume'        and t.count >= 1)
    or (t.feature = 'cover-letter'  and t.count >= 1)
    or (t.feature = 'sarah'         and t.count >= 2))
group by t.feature;

-- ---------------------------------------------------------------------------------------------
-- 5. Time to convert: days from signup to becoming paid is not stored; use stripe_customer_id presence as a proxy
-- ---------------------------------------------------------------------------------------------
select date_trunc('week', c.created_at)::date as signup_week,
       count(*) as signups,
       count(*) filter (where c.plan in ('pro','elite')) as paid_now
from cohort c
group by 1
order by 1 desc;

-- ---------------------------------------------------------------------------------------------
-- 6. Retention: share of each signup week that did anything again 1, 7 and 30 days after signing up.
--    "Activity" = a counted usage event, a saved tool result, or a tracked application after that many days.
-- ---------------------------------------------------------------------------------------------
with activity as (
  select user_id, created_at as at from usage_events
  union all select user_id, updated_at from tool_results
  union all select user_id, created_at from job_applications
)
select date_trunc('week', c.created_at)::date as signup_week,
       count(distinct c.id) as users,
       round(100.0 * count(distinct c.id) filter (where exists (select 1 from activity a where a.user_id = c.id and a.at >= c.created_at + interval '1 day'))  / nullif(count(distinct c.id), 0), 1) as day_1_plus,
       round(100.0 * count(distinct c.id) filter (where exists (select 1 from activity a where a.user_id = c.id and a.at >= c.created_at + interval '7 days')) / nullif(count(distinct c.id), 0), 1) as day_7_plus,
       round(100.0 * count(distinct c.id) filter (where exists (select 1 from activity a where a.user_id = c.id and a.at >= c.created_at + interval '30 days')) / nullif(count(distinct c.id), 0), 1) as day_30_plus
from cohort c
group by 1
order by 1 desc;
