import type { SupabaseClient } from '@supabase/supabase-js'
import { careerProfileToRow, rowToCareerProfile, type CareerProfile } from '@/lib/career-profile'

const LEGACY_COLUMNS = 'name, onboarding_role, onboarding_goal, onboarding_situation, onboarding_experience'
const FULL_COLUMNS = `${LEGACY_COLUMNS}, current_job_title, target_job_title, current_industry, target_industry, current_salary_usd, target_salary_usd, location, employment_status, primary_goal, secondary_goals, career_transition, job_search_stage, has_job_description, current_priority, acquisition_source, acquisition_intent, intended_tool`
const LEGACY_WRITE = new Set(['onboarding_role', 'onboarding_goal', 'onboarding_situation', 'onboarding_experience', 'onboarding_completed', 'onboarded_at'])

// 42703 = undefined column (Postgres), PGRST204 = column not in schema cache (PostgREST).
const isMissingColumn = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === '42703' || e.code === 'PGRST204' || /column .* does not exist|schema cache/i.test(e.message ?? ''))

// Reads the career profile. If the career_profile migration has not been applied yet, falls back to the legacy columns,
// so the app keeps working in either order of deployment.
export async function loadCareerProfile(supabase: SupabaseClient, userId: string): Promise<{ profile: CareerProfile; row: Record<string, unknown> | null }> {
  let { data, error } = await supabase.from('profiles').select(FULL_COLUMNS).eq('id', userId).maybeSingle()
  if (isMissingColumn(error)) {
    ;({ data, error } = await supabase.from('profiles').select(LEGACY_COLUMNS).eq('id', userId).maybeSingle())
  }
  const row = (data ?? null) as unknown as Record<string, unknown> | null
  return { profile: rowToCareerProfile(row), row }
}

// Saves only the provided fields. Falls back to the legacy columns if the migration has not been applied yet.
export async function saveCareerProfile(
  supabase: SupabaseClient,
  userId: string,
  partial: Partial<CareerProfile>,
  extra: Record<string, unknown> = {}
): Promise<{ error: { message: string } | null }> {
  const row = { ...(Object.keys(partial).length ? careerProfileToRow(partial) : {}), ...extra }
  if (Object.keys(row).length === 0) return { error: null }
  let { error } = await supabase.from('profiles').upsert({ id: userId, ...row }, { onConflict: 'id' })
  if (isMissingColumn(error)) {
    const legacyOnly = Object.fromEntries(Object.entries(row).filter(([k]) => LEGACY_WRITE.has(k)))
    if (Object.keys(legacyOnly).length === 0) return { error: null }
    ;({ error } = await supabase.from('profiles').upsert({ id: userId, ...legacyOnly }, { onConflict: 'id' }))
  }
  return { error }
}
