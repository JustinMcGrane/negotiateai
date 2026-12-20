'use client'
import { useState, useEffect } from 'react'
import { Check } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { startCheckout } from '@/lib/checkout'
import { useEntitlements } from '@/lib/entitlements/client'

export default function BillingPage() {
  const [loading, setLoading] = useState<string | null>(null)
  const [currentPlan, setCurrentPlan] = useState<string | null>(null)
  const [checkoutError, setCheckoutError] = useState('')
  const [portalBusy, setPortalBusy] = useState(false)
  const ent = useEntitlements()

  useEffect(() => {
    createClient().auth.getUser().then(async ({ data }) => {
      if (!data.user) return
      const { data: profile } = await createClient().from('profiles').select('plan').eq('id', data.user.id).single()
      setCurrentPlan(profile?.plan ?? 'free')
    })
  }, [])

  async function checkout(priceId: string, key: string) {
    setLoading(key)
    setCheckoutError('')
    const err = await startCheckout({ source: 'billing_page', priceId })
    if (err) { setCheckoutError(err); setLoading(null) }
  }

  async function openPortal() {
    setPortalBusy(true)
    setCheckoutError('')
    try {
      const res = await fetch('/api/billing-portal', { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (data.url) { window.location.href = data.url; return }
    } catch { /* fall through to the message below */ }
    setCheckoutError("We couldn't open your subscription settings. Please try again, or email GetHayven@gmail.com and we'll cancel or change it for you.")
    setPortalBusy(false)
  }

  const chatLimit = (ent.status === 'ready' ? ent.data.features.sarah_chat?.limit : null) ?? 5
  const trialDays = ent.status === 'ready' ? ent.data.trialDays : 0

  const plans = [
    {
      key: 'free',
      name: 'Free',
      price: '$0',
      sub: 'Free, no credit card needed',
      features: [
        `${chatLimit} coaching ${chatLimit === 1 ? 'message' : 'messages'} with Sarah`,
        '1 resume analysis: ATS estimate, strengths, missing keywords, and a preview of the premium parts',
        '1 cover letter preview (opening paragraph only)',
        'Track up to 3 job applications',
        'Salary, paycheck and cost calculators, plus 3 compensation analyzer runs and 3 equity calculator runs per month',
        '2 interview and negotiation practice sessions (1 question with feedback)',
      ],
      cta: 'Current plan',
      disabled: true,
      priceId: '',
    },
    {
      key: 'pro',
      name: 'Pro',
      price: '$20',
      sub: trialDays > 0 ? `/month after a ${trialDays}-day free trial · Cancel anytime` : '/month · Cancel anytime',
      features: [
        'Unlimited conversations with Sarah',
        'Complete resume rewrites, job-specific tailoring and PDF download',
        'Unlimited resume analyses and cover letters',
        'Unlimited job application tracking and job search',
        'Offer evaluator, counter-offer builder, negotiation playbook and raise builder',
        'Full interview and negotiation practice with detailed feedback',
        'Career planning, promotion and annual review tools',
        'Full equity and compensation analysis',
      ],
      cta: 'Upgrade to Pro Now',
      disabled: false,
      priceId: process.env.NEXT_PUBLIC_STRIPE_PRO_PRICE_ID || '',
      highlight: true,
    },
  ]

  return (
    <div style={{ padding: '32px 32px 80px', maxWidth: 860 }}>
      <h1 style={{ fontSize: 18, fontWeight: 500, marginBottom: 8 }}>Billing &amp; plans</h1>
      <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 32 }}>Start free. Upgrade to Pro when you want unlimited coaching and the complete resume and career tools.</p>

      {checkoutError && <p role="alert" style={{ fontSize: 13, color: '#dc2626', marginBottom: 16, lineHeight: 1.5 }}>{checkoutError}</p>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 360px))', gap: 16, marginBottom: 32 }}>
        {plans.map((plan) => (
          <div key={plan.key} style={{
            background: '#fff',
            border: plan.highlight ? '2px solid #141414' : '0.5px solid var(--color-border-tertiary)',
            borderRadius: 12, padding: 24, position: 'relative',
          }}>
            {plan.highlight && <div style={{ position: 'absolute', top: -10, left: 20, background: '#141414', color: '#fff', fontSize: 11, padding: '2px 8px', borderRadius: 4, fontWeight: 600 }}>Most popular</div>}
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4, color: 'var(--color-text-primary)' }}>{plan.name}</div>
            <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em', marginBottom: 2, color: 'var(--color-text-primary)' }}>{plan.price}</div>
            <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)', marginBottom: 20 }}>{plan.sub}</div>
            {plan.features.map((f) => (
              <div key={f} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
                <Check size={12} color="var(--color-success)" style={{ flexShrink: 0, marginTop: 2 }} />
                <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{f}</span>
              </div>
            ))}
            {plan.key === 'free' && currentPlan !== null && currentPlan !== 'free' ? (
              <div style={{ marginTop: 20, width: '100%', height: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, color: 'var(--color-text-tertiary)' }}>
                Free plan
              </div>
            ) : currentPlan === plan.key ? (
              <div style={{
                marginTop: 20, width: '100%', height: 38,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                border: '1.5px solid #16a34a', borderRadius: 8,
                fontSize: 13, fontWeight: 700, color: '#16a34a',
              }}>
                <Check size={14} color="#16a34a" /> Current Plan
              </div>
            ) : plan.key === 'free' ? (
              <div style={{ marginTop: 20, width: '100%', height: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, color: 'var(--color-text-tertiary)' }}>
                Free plan
              </div>
            ) : (
              <button
                disabled={loading === plan.key}
                onClick={() => checkout(plan.priceId, plan.key)}
                style={{
                  marginTop: 20, width: '100%', height: 38,
                  background: plan.highlight ? '#141414' : 'transparent',
                  color: plan.key === 'free' ? 'var(--color-text-primary)' : '#fff',
                  border: plan.key === 'free' ? '0.5px solid var(--color-border-primary)' : 'none',
                  borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: loading === plan.key ? 'default' : 'pointer',
                  opacity: loading === plan.key ? 0.5 : 1,
                }}>
                {loading === plan.key ? 'Loading…' : plan.cta}
              </button>
            )}
          </div>
        ))}
      </div>

      {currentPlan === 'pro' && (
        <div style={{ marginBottom: 24 }}>
          <button
            onClick={openPortal}
            disabled={portalBusy}
            style={{ height: 38, padding: '0 16px', background: 'transparent', border: '0.5px solid var(--color-border-primary)', borderRadius: 8, fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)', cursor: portalBusy ? 'default' : 'pointer', opacity: portalBusy ? 0.5 : 1 }}>
            {portalBusy ? 'Opening…' : 'Manage or cancel subscription'}
          </button>
          <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)', marginTop: 8 }}>Opens Stripe, where you can cancel, update your card or download invoices.</div>
        </div>
      )}

      <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)' }}>
        Payments are processed securely by Stripe. Cancel anytime. Hayven provides AI-generated guidance for informational purposes.
      </div>
    </div>
  )
}
