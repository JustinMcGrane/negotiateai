// Single source of truth for what free and Pro users can do.
// Pure logic only (no imports) so it can be shared by server, client and tests.

export type Plan = 'free' | 'pro'

export type PaywallReason =
  | 'chat_limit_reached'
  | 'resume_analysis_limit_reached'
  | 'resume_rewrite_locked'
  | 'resume_download_locked'
  | 'resume_tailoring_locked'
  | 'cover_letter_locked'
  | 'job_tracker_limit_reached'
  | 'interview_practice_limit_reached'
  | 'negotiation_tool_locked'
  | 'advanced_calculator_locked'
  | 'career_plan_locked'
  | 'general_upgrade'

export type FeatureId =
  | 'sarah_chat'
  | 'resume_analysis'
  | 'resume_rewrite'
  | 'resume_download'
  | 'resume_tailoring'
  | 'cover_letter'
  | 'job_tracker'
  | 'interview_practice'
  | 'calculator_basic'
  | 'calculator_equity'
  | 'calculator_comp'
  | 'negotiation_tools'
  | 'career_plan'
  | 'job_search'

export type UsagePeriod = 'lifetime' | 'monthly'

type Allowance = { limit: number; period: UsagePeriod }

export interface FeatureRule {
  label: string
  reason: PaywallReason
  // open: anyone. metered: free users get an allowance. pro: Pro only.
  access: 'open' | 'metered' | 'pro'
  // usage_tracking.feature key. Kept identical to the pre-existing keys so existing counters carry over.
  usageKey?: string
  // Allowance for accounts created before ENTITLEMENTS_V2_START (their promised allowance is preserved).
  legacy?: Allowance
  // Allowance for accounts created on or after it.
  current?: Allowance
}

// NOTE: this is the one place to change allowances.
export const FEATURES: Record<FeatureId, FeatureRule> = {
  // Sarah career coach (Career Coach page). Legacy: 10 lifetime messages. New: 5.
  sarah_chat: {
    label: 'Sarah career coaching',
    reason: 'chat_limit_reached',
    access: 'metered',
    usageKey: 'recruiter',
    legacy: { limit: 10, period: 'lifetime' },
    current: { limit: 5, period: 'lifetime' },
  },
  // One complete resume analysis. Free users see a preview of the premium parts.
  resume_analysis: {
    label: 'Resume analysis',
    reason: 'resume_analysis_limit_reached',
    access: 'metered',
    usageKey: 'resume',
    legacy: { limit: 1, period: 'monthly' },
    current: { limit: 1, period: 'lifetime' },
  },
  // Pro-only document features. Enforced server-side where the output is produced.
  resume_rewrite: { label: 'Full resume rewrite', reason: 'resume_rewrite_locked', access: 'pro' },
  resume_download: { label: 'Resume PDF download', reason: 'resume_download_locked', access: 'pro' },
  resume_tailoring: { label: 'Job-specific resume tailoring', reason: 'resume_tailoring_locked', access: 'pro' },
  // One cover letter preview (opening paragraph). Full letters are Pro.
  cover_letter: {
    label: 'Cover letter',
    reason: 'cover_letter_locked',
    access: 'metered',
    usageKey: 'cover-letter',
    legacy: { limit: 1, period: 'monthly' },
    current: { limit: 1, period: 'lifetime' },
  },
  // Counted by rows in job_applications (database trigger), not by usage_tracking.
  job_tracker: { label: 'Job tracker', reason: 'job_tracker_limit_reached', access: 'open' },
  // Interview and negotiation practice (/api/negotiate). Legacy kept 10/month.
  interview_practice: {
    label: 'Interview and negotiation practice',
    reason: 'interview_practice_limit_reached',
    access: 'metered',
    usageKey: 'sarah',
    legacy: { limit: 10, period: 'monthly' },
    current: { limit: 2, period: 'lifetime' },
  },
  // Local calculator with no AI cost.
  calculator_basic: { label: 'Salary and cost calculators', reason: 'advanced_calculator_locked', access: 'open' },
  // AI-backed calculators: basic numbers free (limited runs), AI analysis is Pro.
  calculator_equity: {
    label: 'Equity calculator',
    reason: 'advanced_calculator_locked',
    access: 'metered',
    usageKey: 'equity-model',
    legacy: { limit: 3, period: 'monthly' },
    current: { limit: 3, period: 'monthly' },
  },
  calculator_comp: {
    label: 'Compensation analyzer',
    reason: 'advanced_calculator_locked',
    access: 'metered',
    usageKey: 'comp-analyze',
    legacy: { limit: 3, period: 'monthly' },
    current: { limit: 3, period: 'monthly' },
  },
  // Counter-offer, objections, playbook, offer evaluator, raise builder, roleplay, live coach, etc.
  negotiation_tools: { label: 'Advanced negotiation tools', reason: 'negotiation_tool_locked', access: 'pro' },
  career_plan: { label: 'Career plan and promotion tools', reason: 'career_plan_locked', access: 'pro' },
  // Calls a paid external jobs API, so it is Pro-only and enforced on the server.
  job_search: { label: 'Job search', reason: 'general_upgrade', access: 'pro' },
}

// Free users may keep at most this many job applications. Mirrored in the SQL trigger in
// supabase/migrations/20261218_entitlements.sql — change both together.
export const FREE_JOB_APPLICATION_LIMIT = 3

// Accounts created before this instant keep their previously promised allowances.
export const DEFAULT_V2_START = '2026-12-20T00:00:00.000Z'

export function isProPlan(plan: string | null | undefined): boolean {
  const p = (plan ?? '').toLowerCase()
  return p === 'pro' || p === 'elite'
}

export function toPlan(plan: string | null | undefined): Plan {
  return isProPlan(plan) ? 'pro' : 'free'
}

export function isLegacyAccount(createdAt: string | null | undefined, v2Start: string = DEFAULT_V2_START): boolean {
  if (!createdAt) return true // unknown age: never take an allowance away
  const created = Date.parse(createdAt)
  const cutoff = Date.parse(v2Start)
  if (Number.isNaN(created) || Number.isNaN(cutoff)) return true
  return created < cutoff
}

export function periodKey(period: UsagePeriod, now: Date = new Date()): string {
  if (period === 'lifetime') return 'lifetime'
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export function getAllowance(feature: FeatureId, legacy: boolean): Allowance | null {
  const rule = FEATURES[feature]
  if (rule.access !== 'metered') return null
  return (legacy ? rule.legacy : rule.current) ?? null
}

export interface AccessDecision {
  allowed: boolean
  isPro: boolean
  metered: boolean
  limit: number | null
  used: number
  remaining: number | null // null = unlimited
  period: UsagePeriod | null
  reason: PaywallReason | null // set only when allowed === false
}

// Whether a user may start `feature` right now. `used` must be the confirmed server count.
export function decideAccess(input: { feature: FeatureId; plan: Plan; legacy: boolean; used: number }): AccessDecision {
  const { feature, plan, legacy, used } = input
  const rule = FEATURES[feature]
  const isPro = plan === 'pro'

  if (isPro || rule.access === 'open') {
    return { allowed: true, isPro, metered: false, limit: null, used, remaining: null, period: null, reason: null }
  }
  if (rule.access === 'pro') {
    return { allowed: false, isPro, metered: false, limit: 0, used: 0, remaining: 0, period: null, reason: rule.reason }
  }
  const allowance = getAllowance(feature, legacy)
  if (!allowance) {
    return { allowed: false, isPro, metered: true, limit: 0, used, remaining: 0, period: null, reason: rule.reason }
  }
  const remaining = Math.max(0, allowance.limit - used)
  return {
    allowed: remaining > 0,
    isPro,
    metered: true,
    limit: allowance.limit,
    used,
    remaining,
    period: allowance.period,
    reason: remaining > 0 ? null : rule.reason,
  }
}

// What a free user may see of a result that Pro users get in full.
export function limitsForFree(feature: FeatureId): { resumeBullets: number; resumeRecommendations: number; coverLetterParagraphs: number } {
  void feature
  return { resumeBullets: 3, resumeRecommendations: 3, coverLetterParagraphs: 1 }
}

// Human-readable summary used by the billing page, FAQs and dashboard.
export function describeAllowance(feature: FeatureId, legacy: boolean): string | null {
  const a = getAllowance(feature, legacy)
  if (!a) return null
  return a.period === 'lifetime' ? `${a.limit} free` : `${a.limit} free per month`
}
