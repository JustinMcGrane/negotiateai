import posthog from 'posthog-js'
import { getAcquisition } from '@/lib/acquisition'

// Privacy rules for everything sent from here:
// - never raw resumes, salary amounts, message text, job descriptions, names or emails
// - only short labels, counts and booleans
// - nothing is sent if the visitor declined cookies/tracking

export type AnalyticsEvent =
  // acquisition
  | 'landing_page_viewed' | 'acquisition_source_identified' | 'primary_cta_clicked' | 'calculator_started' | 'calculator_completed'
  // registration
  | 'signup_started' | 'signup_completed' | 'signup_failed' | 'email_verification_completed' | 'google_signup_completed'
  // onboarding
  | 'onboarding_started' | 'onboarding_response_submitted' | 'onboarding_completed' | 'onboarding_skipped' | 'career_goal_selected'
  // activation
  | 'dashboard_viewed' | 'recommended_action_clicked' | 'first_chat_message_sent' | 'first_ai_response_received'
  | 'resume_uploaded' | 'resume_analysis_started' | 'resume_analysis_completed' | 'job_description_added'
  | 'cover_letter_generated' | 'first_value_received' | 'application_added'
  // monetization
  | 'premium_feature_clicked' | 'paywall_viewed' | 'paywall_dismissed' | 'upgrade_clicked'
  | 'checkout_started' | 'checkout_cancelled' | 'checkout_failed' | 'checkout_redirected' | 'checkout_clicked'
  // retention
  | 'returning_user' | 'second_session_started' | 'saved_result_reopened' | 'resume_reanalyzed' | 'subsequent_application_added'

type Primitive = string | number | boolean | null

const FORBIDDEN_KEY = /email|salary|resume_?text|content|message|job_?description|prompt|password|token|phone|address|first_?name|last_?name|full_?name/i

export function getConsent(): 'granted' | 'declined' | 'unset' {
  try {
    const v = localStorage.getItem('cookie-consent')
    return v === 'granted' || v === 'declined' ? v : 'unset'
  } catch {
    return 'unset'
  }
}

export function sanitizeProps(props: Record<string, unknown>): Record<string, Primitive> {
  const out: Record<string, Primitive> = {}
  for (const [key, value] of Object.entries(props)) {
    if (FORBIDDEN_KEY.test(key)) continue
    if (value === null || typeof value === 'number' || typeof value === 'boolean') out[key] = value as Primitive
    else if (typeof value === 'string') out[key] = value.slice(0, 80)
  }
  return out
}

function deviceCategory(): string {
  if (typeof window === 'undefined') return 'unknown'
  const w = window.innerWidth
  return w < 768 ? 'mobile' : w < 1100 ? 'tablet' : 'desktop'
}

const sent = new Set<string>()

// Non-sensitive context attached to every event once the app knows it (set by the dashboard).
// Only labels and counts: never names, emails, salaries or message text.
const context: { subscription_tier?: string; career_goal?: string; days_since_signup?: number; internal_user?: boolean } = {}
export function setAnalyticsContext(next: typeof context) { Object.assign(context, next) }

// `dedupeKey`: send at most once per browser session for this key (React strict mode, re-renders, retries).
export function track(event: AnalyticsEvent, props: Record<string, unknown> = {}, opts: { dedupeKey?: string } = {}) {
  if (typeof window === 'undefined') return
  if (getConsent() === 'declined') return
  if (opts.dedupeKey) {
    const key = `${event}:${opts.dedupeKey}`
    if (sent.has(key)) return
    sent.add(key)
  }
  try {
    const acq = getAcquisition()
    posthog.capture(event, {
      ...sanitizeProps(props),
      landing_page: acq?.landing || null,
      acquisition_channel: acq?.source || null,
      acquisition_intent: acq?.intent || null,
      device_category: deviceCategory(),
      ...context,
    })
  } catch {
    // analytics must never break the product
  }
}
