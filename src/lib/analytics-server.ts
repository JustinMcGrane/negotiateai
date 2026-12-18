// Server-confirmed analytics (e.g. real subscription activations from Stripe webhooks).
// Sends only an internal user id and non-sensitive labels. Never throws.

export async function serverTrack(
  event: 'subscription_activated' | 'subscription_cancelled' | 'checkout_completed' | 'google_signup_completed' | 'email_verification_completed',
  userId: string | null | undefined,
  props: Record<string, string | number | boolean | null> = {},
  insertId?: string
): Promise<void> {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY
  if (!key || !userId) return
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com'
  try {
    await fetch(`${host.replace(/\/$/, '')}/capture/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: key,
        event,
        distinct_id: userId,
        // $insert_id lets PostHog drop a duplicate delivery of the same Stripe event.
        properties: { ...props, source: 'server', ...(insertId ? { $insert_id: `${event}:${insertId}` } : {}) },
      }),
      signal: AbortSignal.timeout(4000),
    })
  } catch {
    // analytics must never break billing
  }
}
