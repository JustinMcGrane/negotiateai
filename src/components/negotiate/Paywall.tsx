'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { X, Check } from 'lucide-react'
import { startCheckout } from '@/lib/checkout'
import { track } from '@/lib/analytics'
import { getPaywallCopy, type PaywallContext } from '@/lib/entitlements/paywall-copy'
import type { PaywallReason } from '@/lib/entitlements/policy'

interface Props {
  // Why the paywall is showing. Must come from the server (or a Pro-only feature the user just tried).
  reason: PaywallReason
  // Where this was triggered from, e.g. 'resume_download'. Used for analytics only.
  source: string
  // Human feature name, e.g. 'Resume PDF download'.
  feature?: string
  context?: PaywallContext
  // Internal path to return to after checkout (or if the user cancels). Defaults to the current page.
  returnPath?: string
  // Genuine, already-earned result to show above the pitch (e.g. a resume preview). Never invented content.
  preview?: ReactNode
  // 'modal' floats over the page (the page underneath keeps all of the user's work). 'inline' renders in place.
  variant?: 'modal' | 'inline'
  onClose?: () => void
}

export function Paywall({ reason, source, feature, context, returnPath, preview, variant = 'modal', onClose }: Props) {
  const copy = getPaywallCopy(reason, context)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    track('paywall_viewed', { reason, source, feature: feature ?? null, remaining: context?.remaining ?? null }, { dedupeKey: `${reason}:${source}` })
    if (variant === 'modal') dialogRef.current?.focus()
  }, [reason, source, feature, context?.remaining, variant])

  useEffect(() => {
    if (variant !== 'modal' || !onClose) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') dismiss() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant, onClose])

  function dismiss() {
    track('paywall_dismissed', { reason, source })
    onClose?.()
  }

  async function upgrade() {
    setLoading(true)
    setError('')
    track('upgrade_clicked', { reason, source })
    const err = await startCheckout({ source, reason, returnPath })
    if (err) { setError(err); setLoading(false) }
  }

  const card = (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role={variant === 'modal' ? 'dialog' : 'region'}
      aria-modal={variant === 'modal' ? true : undefined}
      aria-labelledby="paywall-title"
      style={{
        background: '#0f172a', borderRadius: 16, padding: '28px 24px', width: '100%', maxWidth: 460,
        border: '1px solid rgba(255,255,255,0.1)', boxShadow: variant === 'modal' ? '0 24px 60px rgba(0,0,0,0.5)' : 'none',
        position: 'relative', maxHeight: variant === 'modal' ? 'calc(100dvh - 40px)' : undefined,
        overflowY: variant === 'modal' ? 'auto' : undefined, outline: 'none',
      }}
      onClick={e => e.stopPropagation()}
    >
      {onClose && (
        <button
          onClick={dismiss}
          aria-label="Close and return to your work"
          style={{ position: 'absolute', top: 8, right: 8, width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', color: 'rgba(255,255,255,0.55)', cursor: 'pointer' }}
        >
          <X size={18} />
        </button>
      )}

      <p style={{ fontSize: 12, fontWeight: 600, color: '#60a5fa', letterSpacing: '0.06em', textTransform: 'uppercase', margin: '0 0 10px', paddingRight: 36 }}>
        {copy.eyebrow}
      </p>
      <h2 id="paywall-title" style={{ fontSize: 22, fontWeight: 800, color: '#fff', lineHeight: 1.3, letterSpacing: '-0.02em', margin: '0 0 8px' }}>
        {copy.headline}
      </h2>
      <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.7)', lineHeight: 1.6, margin: '0 0 18px' }}>{copy.subheadline}</p>

      {preview && <div style={{ marginBottom: 18 }}>{preview}</div>}

      <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 22px' }}>
        {copy.benefits.map(b => (
          <li key={b} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 9 }}>
            <span style={{ width: 18, height: 18, borderRadius: '50%', background: 'rgba(59,130,246,0.2)', border: '1px solid rgba(59,130,246,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>
              <Check size={10} color="#60a5fa" />
            </span>
            <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.8)', lineHeight: 1.45 }}>{b}</span>
          </li>
        ))}
      </ul>

      <button
        onClick={upgrade}
        disabled={loading}
        style={{
          width: '100%', minHeight: 48, border: 'none', borderRadius: 10, cursor: loading ? 'default' : 'pointer',
          background: 'linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)', color: '#fff',
          fontSize: 15, fontWeight: 700, opacity: loading ? 0.7 : 1, boxShadow: '0 4px 20px rgba(59,130,246,0.3)',
        }}
      >
        {loading ? 'Opening checkout…' : copy.cta}
      </button>
      {error && <p role="alert" style={{ fontSize: 13, color: '#fca5a5', margin: '10px 0 0', lineHeight: 1.5 }}>{error}</p>}
      <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.45)', textAlign: 'center', margin: '12px 0 0', lineHeight: 1.5 }}>{copy.secondary}</p>
      {onClose && (
        <button
          onClick={dismiss}
          style={{ display: 'block', margin: '8px auto 0', minHeight: 44, background: 'none', border: 'none', color: 'rgba(255,255,255,0.55)', fontSize: 13, cursor: 'pointer', textDecoration: 'underline' }}
        >
          Not now — back to my work
        </button>
      )}
    </div>
  )

  if (variant === 'inline') return <div style={{ margin: '24px 0', display: 'flex', justifyContent: 'center' }}>{card}</div>

  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 20 }}
      onClick={onClose ? dismiss : undefined}
    >
      {card}
    </div>
  )
}
