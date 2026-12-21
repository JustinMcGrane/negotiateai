// The plan a Stripe checkout session actually paid for. A one-time payment is a report, never Pro.
export function planForSession(
  session: { mode?: string | null; metadata?: Record<string, string> | null },
  elitePriceId: string | undefined = process.env.STRIPE_ELITE_PRICE_ID,
): 'pro' | 'elite' | 'report' {
  if (session.mode !== 'subscription') return 'report'
  const priceId = session.metadata?.priceId
  return priceId && elitePriceId && priceId === elitePriceId ? 'elite' : 'pro'
}

// A guest purchase may be claimed by a signed-in user only when the email paid with is that user's
// verified email, and the Stripe customer is not already attached to someone else.
export function canClaimGuestPurchase(input: {
  paidEmail: string | null | undefined
  userEmail: string | null | undefined
  userEmailConfirmed: boolean
  customerOwner: string | null | undefined
  userId: string
}): boolean {
  const paid = input.paidEmail?.trim().toLowerCase()
  const mine = input.userEmail?.trim().toLowerCase()
  if (!paid || !mine || paid !== mine || !input.userEmailConfirmed) return false
  return !input.customerOwner || input.customerOwner === input.userId
}

// The live Hayven Pro price ($20/month). Price IDs are not secret.
export const HAYVEN_PRO_PRICE_ID = 'price_1UmataHh9yQLJttUwGu9Iz81'

// Checkout only ever starts for prices Hayven actually sells: the live Pro price plus the prices the
// deployment is configured with. Anything else a browser sends (an old, cheaper or test price) is refused.
export function allowedPriceIds(env: Record<string, string | undefined> = process.env): Set<string> {
  const configured = [
    env.NEXT_PUBLIC_STRIPE_PRO_PRICE_ID,
    env.STRIPE_PRO_PRICE_ID,
    env.STRIPE_PRO_TRIAL_PRICE_ID,
    env.STRIPE_REPORT_PRICE_ID,
    env.STRIPE_ELITE_PRICE_ID,
  ]
  return new Set([HAYVEN_PRO_PRICE_ID, ...configured].map(v => v?.trim()).filter((v): v is string => !!v && v.startsWith('price_')))
}

export function isAllowedPrice(priceId: unknown, env: Record<string, string | undefined> = process.env): priceId is string {
  return typeof priceId === 'string' && allowedPriceIds(env).has(priceId)
}
