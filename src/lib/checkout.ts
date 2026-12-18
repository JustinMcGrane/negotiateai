import posthog from 'posthog-js'

export const CHECKOUT_ERROR_MESSAGE =
  "We couldn't start checkout. Please try again, or email GetHayven@gmail.com and we'll sort it out."

// Starts Stripe checkout. On success the browser navigates away and this resolves to null;
// on failure it resolves to a message to show the user.
export async function startCheckout(opts: { source: string; priceId?: string; returnPath?: string }): Promise<string | null> {
  const priceId = opts.priceId ?? process.env.NEXT_PUBLIC_STRIPE_PRO_PRICE_ID ?? ''
  const base = { source: opts.source }
  posthog.capture('checkout_clicked', base)

  if (!priceId) {
    posthog.capture('checkout_failed', { ...base, reason: 'missing_price_id' })
    return CHECKOUT_ERROR_MESSAGE
  }

  try {
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ priceId, ...(opts.returnPath ? { returnPath: opts.returnPath } : {}) }),
    })
    const data = await res.json().catch(() => ({}))
    if (data.url) {
      posthog.capture('checkout_redirected', base)
      window.location.href = data.url
      return null
    }
    posthog.capture('checkout_failed', { ...base, reason: 'no_url', status: res.status })
  } catch {
    posthog.capture('checkout_failed', { ...base, reason: 'network' })
  }
  return CHECKOUT_ERROR_MESSAGE
}
