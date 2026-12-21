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
