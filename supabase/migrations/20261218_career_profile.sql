-- Structured career profile. Additive and backward compatible: nothing is dropped or overwritten.
-- Existing onboarding_* columns keep working and keep being written for older code paths.
-- Safe to run more than once.

alter table profiles
  add column if not exists current_job_title text,
  add column if not exists target_job_title text,
  add column if not exists current_industry text,
  add column if not exists target_industry text,
  add column if not exists current_salary_usd integer,
  add column if not exists target_salary_usd integer,
  add column if not exists location text,
  add column if not exists employment_status text,
  add column if not exists primary_goal text,
  add column if not exists secondary_goals text[] default '{}',
  add column if not exists career_transition boolean,
  add column if not exists job_search_stage text,
  add column if not exists has_job_description boolean default false,
  add column if not exists current_priority text,
  add column if not exists acquisition_source text,
  add column if not exists acquisition_landing text,
  add column if not exists acquisition_intent text,
  add column if not exists intended_tool text,
  add column if not exists career_profile_updated_at timestamptz;

-- Light validation. Constraints are added only if missing so re-running is safe.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_primary_goal_check') then
    alter table profiles add constraint profiles_primary_goal_check check (
      primary_goal is null or primary_goal in
      ('new_job','career_change','negotiate_offer','raise','promotion','resume','interview_prep','evaluate_comp'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_job_search_stage_check') then
    alter table profiles add constraint profiles_job_search_stage_check check (
      job_search_stage is null or job_search_stage in ('not_started','exploring','applying','interviewing','offer'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_employment_status_check') then
    alter table profiles add constraint profiles_employment_status_check check (
      employment_status is null or employment_status in ('employed','unemployed','student','freelance','other'));
  end if;
end $$;

-- Backfill from the old onboarding columns, ONLY where the new field is still empty.
-- onboarding_role was captured as the person's role/field, so it is treated as their CURRENT title.
update profiles set current_job_title = onboarding_role
  where current_job_title is null and onboarding_role is not null and onboarding_role <> '';

update profiles set primary_goal = case onboarding_goal
    when 'new_job' then 'new_job'
    when 'negotiate' then 'negotiate_offer'
    when 'raise' then 'raise'
    when 'resume' then 'resume'
  end
  where primary_goal is null and onboarding_goal in ('new_job','negotiate','raise','resume');

update profiles set job_search_stage = case onboarding_situation
    when 'actively_looking' then 'applying'
    when 'casually_looking' then 'exploring'
    when 'have_offer' then 'offer'
  end
  where job_search_stage is null and onboarding_situation in ('actively_looking','casually_looking','have_offer');

update profiles set employment_status = 'employed'
  where employment_status is null and onboarding_situation in ('employed','have_offer');

-- Users keep full control of their own row (existing profile RLS policies apply to the new columns).
