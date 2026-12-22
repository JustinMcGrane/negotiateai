'use client'
import { useState } from 'react'
import { Check, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { startCheckout } from '@/lib/checkout'
import { CheckoutReturnBanner } from '@/components/negotiate/CheckoutReturnBanner'

export default function UpgradePage() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function checkout() {
    setLoading(true)
    setError('')
    const err = await startCheckout({ source: 'upgrade_page' })
    if (err) { setError(err); setLoading(false) }
  }

  const features = [
    'Unlimited conversations with Sarah (free includes 5 messages)',
    'Unlimited resume analyses, full rewrites, tailoring and PDF download (free includes 1 analysis preview)',
    'Unlimited job tracker (free tracks up to 3 applications)',
    'Offer evaluator and counter-offer builder (Pro)',
    'Unlimited equity calculator runs and full analysis (free includes 3 runs per month)',
    'Negotiation playbook and raise builder (Pro)',
    'Full cover letters, unlimited (free includes 1 opening-paragraph preview)',
  ]

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-background-secondary)', padding: '96px 24px 80px', paddingTop: 'calc(96px + var(--checkout-banner-height, 0px))' }}>
      <CheckoutReturnBanner />
      <div style={{ maxWidth: 480, margin: '0 auto' }}>
        <Link href="/dashboard" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--color-text-secondary)', textDecoration: 'none', marginBottom: 32 }}>
          <ArrowLeft size={14} /> Back to dashboard
        </Link>

        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <h1 style={{ fontSize: 32, fontWeight: 700, letterSpacing: '-0.02em', marginBottom: 12 }}>
            Upgrade to Pro
          </h1>
          <p style={{ fontSize: 16, color: 'var(--color-text-secondary)', maxWidth: 400, margin: '0 auto' }}>
            Unlimited access to Sarah and every tool — $20/month. Cancel anytime.
          </p>
        </div>

        <div style={{
          background: '#fff',
          border: '2px solid #141414',
          borderRadius: 16, padding: 32,
          position: 'relative',
        }}>
          <div style={{ position: 'absolute', top: -11, left: 24, background: '#141414', color: '#fff', fontSize: 11, padding: '2px 10px', borderRadius: 4, fontWeight: 600 }}>
            Pro
          </div>

          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: '-0.02em' }}>$20</div>
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2 }}>/month · Cancel anytime</div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 28 }}>
            {features.map((f) => (
              <div key={f} style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <Check size={13} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
                <span style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.4 }}>{f}</span>
              </div>
            ))}
          </div>

          <button
            disabled={loading}
            onClick={checkout}
            style={{
              width: '100%', height: 48,
              background: 'linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)',
              color: '#fff',
              border: 'none', borderRadius: 10,
              fontSize: 15, fontWeight: 700, cursor: loading ? 'default' : 'pointer',
              opacity: loading ? 0.6 : 1,
            }}
          >
            {loading ? 'Loading…' : 'Upgrade to Pro Now'}
          </button>
          {error && <p role="alert" style={{ fontSize: 13, color: '#dc2626', marginTop: 12, lineHeight: 1.5 }}>{error}</p>}
        </div>

        <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--color-text-tertiary)', marginTop: 20 }}>
          Payments processed securely by Stripe. Cancel anytime.
        </p>
      </div>
    </div>
  )
}
