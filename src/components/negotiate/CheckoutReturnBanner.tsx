'use client'
import { useEffect, useState } from 'react'
import { track } from '@/lib/analytics'

type State = 'hidden' | 'activating' | 'active' | 'pending' | 'cancelled'

// Shown after returning from Stripe. Confirms the payment so Pro unlocks immediately,
// and reassures the user that their work is untouched if they cancelled.
export function CheckoutReturnBanner() {
  const [state, setState] = useState<State>('hidden')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const upgraded = params.get('upgraded') === '1'
    const cancelled = params.get('checkout') === 'cancelled'
    if (!upgraded && !cancelled) return
    const sessionId = params.get('session_id')

    // Tidy the address bar so a refresh does not repeat this.
    params.delete('upgraded'); params.delete('checkout'); params.delete('session_id')
    const qs = params.toString()
    window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash)

    if (cancelled) { setState('cancelled'); track('checkout_cancelled', {}); return }

    setState('activating')
    let stopped = false
    async function run() {
      for (let i = 0; i < 8 && !stopped; i++) {
        try {
          if (sessionId) {
            const r = await fetch('/api/checkout/confirm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId }) })
            const d = await r.json().catch(() => ({}))
            if (d.isPro) { setState('active'); return }
          }
          const e = await fetch('/api/entitlements', { cache: 'no-store' }).then(r => r.json()).catch(() => null)
          if (e?.isPro) { setState('active'); return }
        } catch { /* retry */ }
        await new Promise(res => setTimeout(res, 2000))
      }
      if (!stopped) setState('pending')
    }
    run()
    return () => { stopped = true }
  }, [])

  useEffect(() => {
    if (state === 'active') {
      const t = setTimeout(() => window.location.reload(), 1200) // reload so every page reflects Pro
      return () => clearTimeout(t)
    }
  }, [state])

  useEffect(() => {
    const root = document.documentElement
    if (state === 'hidden') {
      root.style.setProperty('--checkout-banner-height', '0px')
      return
    }
    root.style.setProperty('--checkout-banner-height', '44px')
    return () => { root.style.setProperty('--checkout-banner-height', '0px') }
  }, [state])

  if (state === 'hidden') return null
  const text: Record<Exclude<State, 'hidden'>, string> = {
    activating: 'Confirming your payment and unlocking Pro…',
    active: 'Pro is active. Everything is unlocked.',
    pending: 'Your payment went through. Activation can take a minute — refresh this page shortly.',
    cancelled: 'No problem. Checkout was cancelled and your work is exactly where you left it.',
  }
  return (
    <div role="status" style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 120, minHeight: 44, background: state === 'active' ? '#065f46' : '#0f172a', color: '#fff', padding: '10px 16px', fontSize: 13, boxShadow: '0 8px 24px rgba(0,0,0,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
      <span>{text[state]}</span>
      {(state === 'pending' || state === 'cancelled') && (
        <button onClick={() => setState('hidden')} aria-label="Dismiss" style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.7)', cursor: 'pointer', minWidth: 32, minHeight: 32, fontSize: 16 }}>×</button>
      )}
    </div>
  )
}
