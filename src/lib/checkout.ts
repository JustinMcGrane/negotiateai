import { track } from '@/lib/analytics'
import { safeInternalPath } from '@/lib/acquisition'

export const CHECKOUT_ERROR_MESSAGE =
  "We couldn't start checkout. Please try again, or email hello@gethayven.com and we'll sort it out."

// Starts Stripe checkout. On success the browser navigates away and this resolves to null;
// on failure it resolves to a message to show the user.
// `returnPath` is where the user lands after paying (and after cancelling): their own work, not a generic dashboard.
export async function startCheckout(opts: { source: string; reason?: string; priceId?: string; returnPath?: string }): Promise<string | null> {
  const priceId = opts.priceId || process.env.NEXT_PUBLIC_STRIPE_PRO_PRICE_ID || ''
  const returnPath = safeInternalPath(opts.returnPath ?? (typeof window !== 'undefined' ? window.location.pathname : '/dashboard'))
  const base = { source: opts.source, reason: opts.reason ?? null }
  track('checkout_started', base)

  if (!priceId) {
    track('checkout_failed', { ...base, failure: 'missing_price_id' })
    return CHECKOUT_ERROR_MESSAGE
  }

  try {
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ priceId, returnPath, source: opts.source, reason: opts.reason }),
    })
    const data = await res.json().catch(() => ({}))
    if (data.url) {
      track('checkout_redirected', base)
      window.location.href = data.url
      return null
    }
    if (res.status === 409 && data.error === 'already_subscribed') {
      window.location.href = returnPath
      return null
    }
    track('checkout_failed', { ...base, failure: 'no_url', status: res.status })
  } catch {
    track('checkout_failed', { ...base, failure: 'network' })
  }
  return CHECKOUT_ERROR_MESSAGE
}
