import { createHash } from 'crypto'
import { createServiceClient } from '@/lib/supabase/server'
import {
  DEFAULT_V2_START,
  FEATURES,
  decideAccess,
  getAllowance,
  isLegacyAccount,
  periodKey,
  toPlan,
  type AccessDecision,
  type FeatureId,
  type PaywallReason,
  type Plan,
} from './policy'

// Bind a client request ID to the inputs of that request. A retry with the same
// ID and the same inputs stays idempotent. Reusing the ID with different inputs
// becomes a different counted request, so it cannot unlock another unpaid result.
export function bindUsageRequestId(requestId: string | undefined, payload: unknown): string | undefined {
  if (!requestId) return undefined
  const digest = createHash('sha256').update(JSON.stringify(payload ?? null)).digest('hex').slice(0, 32)
  return `${requestId}:${digest}`
}

export interface EntitlementContext {
  userId: string
  plan: Plan
  legacy: boolean
}

// The only place that decides a user's plan on the server. Every route should go through this.
export async function getEntitlementContext(userId: string): Promise<EntitlementContext> {
  const svc = createServiceClient()
  const { data } = await svc.from('profiles').select('plan, created_at').eq('id', userId).single()
  const v2Start = process.env.ENTITLEMENTS_V2_START || DEFAULT_V2_START
  return { userId, plan: toPlan(data?.plan), legacy: isLegacyAccount(data?.created_at, v2Start) }
}

async function readUsed(ctx: EntitlementContext, feature: FeatureId): Promise<number> {
  const rule = FEATURES[feature]
  const allowance = getAllowance(feature, ctx.legacy)
  if (!rule.usageKey || !allowance) return 0
  const svc = createServiceClient()
  const { data, error } = await svc
    .from('usage_tracking')
    .select('count')
    .eq('user_id', ctx.userId)
    .eq('feature', rule.usageKey)
    .eq('period', periodKey(allowance.period))
    .maybeSingle()
  // A failed lookup must not look like unused allowance.
  if (error) throw new Error(`usage lookup failed: ${error.message}`)
  return data?.count ?? 0
}

// Read-only. Never changes any counter, so opening a tool or viewing a result is always free.
export async function canUseFeature(ctx: EntitlementContext, feature: FeatureId): Promise<AccessDecision> {
  const rule = FEATURES[feature]
  const used = ctx.plan === 'pro' || rule.access !== 'metered' ? 0 : await readUsed(ctx, feature)
  return decideAccess({ feature, plan: ctx.plan, legacy: ctx.legacy, used })
}

export async function getRemainingUsage(ctx: EntitlementContext, feature: FeatureId): Promise<number | null> {
  return (await canUseFeature(ctx, feature)).remaining
}

export async function getPaywallReason(ctx: EntitlementContext, feature: FeatureId): Promise<PaywallReason | null> {
  return (await canUseFeature(ctx, feature)).reason
}

export interface RecordResult {
  ok: boolean // false = the allowance was already exhausted; do not deliver the result
  used: number
  limit: number | null
}

// Call ONLY after the work succeeded and you are about to deliver a valid, non-empty result.
// Atomic and idempotent: concurrent requests cannot exceed the limit and a retried requestId is not charged twice.
export async function recordSuccessfulUsage(
  ctx: EntitlementContext,
  feature: FeatureId,
  opts: { requestId?: string } = {}
): Promise<RecordResult> {
  const rule = FEATURES[feature]
  const allowance = getAllowance(feature, ctx.legacy)
  if (ctx.plan === 'pro' || rule.access !== 'metered' || !rule.usageKey || !allowance) {
    return { ok: true, used: 0, limit: null }
  }

  const svc = createServiceClient()
  const period = periodKey(allowance.period)
  const { data, error } = await svc.rpc('record_usage', {
    p_user: ctx.userId,
    p_feature: rule.usageKey,
    p_period: period,
    p_limit: allowance.limit,
    p_request_id: opts.requestId ?? null,
  })

  if (!error && Array.isArray(data) && data[0]) {
    return { ok: !!data[0].ok, used: Number(data[0].used ?? 0), limit: allowance.limit }
  }

  // The migration has not been applied yet: fall back to a conditional update so the app keeps working.
  // Weaker than the RPC (not strictly race-free), but it still only counts successes.
  console.warn('[entitlements] record_usage RPC unavailable, using fallback:', error?.message)
  const { data: row } = await svc
    .from('usage_tracking')
    .select('count')
    .eq('user_id', ctx.userId)
    .eq('feature', rule.usageKey)
    .eq('period', period)
    .maybeSingle()
  const used = row?.count ?? 0
  if (used >= allowance.limit) return { ok: false, used, limit: allowance.limit }
  if (row) {
    const { data: updated } = await svc
      .from('usage_tracking')
      .update({ count: used + 1 })
      .eq('user_id', ctx.userId)
      .eq('feature', rule.usageKey)
      .eq('period', period)
      .eq('count', used) // optimistic lock: only one concurrent writer wins
      .select('count')
    if (!updated || updated.length === 0) return { ok: false, used, limit: allowance.limit }
  } else {
    const { error: insertError } = await svc
      .from('usage_tracking')
      .insert({ user_id: ctx.userId, feature: rule.usageKey, period, count: 1 })
    if (insertError) return { ok: false, used, limit: allowance.limit }
  }
  return { ok: true, used: used + 1, limit: allowance.limit }
}

// Pro-only features that have no counter (PDF export, full rewrites, advanced tools).
export async function requirePro(ctx: EntitlementContext, feature: FeatureId): Promise<{ ok: true } | { ok: false; reason: PaywallReason }> {
  if (ctx.plan === 'pro') return { ok: true }
  return { ok: false, reason: FEATURES[feature].reason }
}

export function paywallResponseBody(feature: FeatureId, decision: Pick<AccessDecision, 'reason' | 'used' | 'limit' | 'remaining'>) {
  return {
    error: 'paywall',
    feature,
    reason: decision.reason ?? FEATURES[feature].reason,
    used: decision.used,
    limit: decision.limit,
    remaining: decision.remaining ?? 0,
  }
}

export const PRO_TRIAL_DAYS = 7

// A trial exists only when the price being sold is the dedicated trial price (see /api/checkout).
export function trialDaysForPrice(priceId: string | null | undefined): number {
  const trialPrice = process.env.STRIPE_PRO_TRIAL_PRICE_ID
  return trialPrice && priceId && priceId === trialPrice ? PRO_TRIAL_DAYS : 0
}

// One-line guard for Pro-only API routes. Returns a 403 paywall response for free users, otherwise null.
export async function proGateResponse(userId: string, feature: FeatureId): Promise<Response | null> {
  const ctx = await getEntitlementContext(userId)
  if (ctx.plan === 'pro') return null
  return Response.json({ error: 'paywall', feature, reason: FEATURES[feature].reason }, { status: 403 })
}
