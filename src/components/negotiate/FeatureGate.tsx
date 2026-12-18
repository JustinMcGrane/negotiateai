'use client'
import type { ReactNode } from 'react'
import { useEntitlements } from '@/lib/entitlements/client'
import { Paywall } from '@/components/negotiate/Paywall'
import type { FeatureId, PaywallReason } from '@/lib/entitlements/policy'
import type { PaywallContext } from '@/lib/entitlements/paywall-copy'

interface Props {
  feature: FeatureId
  children: ReactNode
  // Shown above the paywall when the tool is locked, so the user still sees what the tool is.
  title?: string
  description?: string
  context?: PaywallContext
}

// Blocks a page ONLY when the server says this user has no access to the feature right now.
// - free user with an unused allowance: children render (they can use the tool and get the promised result)
// - Pro user: children render
// - entitlement lookup failed: children render (the server still enforces; we never lock out a customer on a network error)
export function FeatureGate({ feature, children, title, description, context }: Props) {
  const ent = useEntitlements()

  if (ent.status === 'loading') {
    return <div style={{ padding: '40px 0', display: 'flex', justifyContent: 'center' }}><div className="skeleton" style={{ width: 320, height: 160, borderRadius: 12 }} /></div>
  }
  if (ent.status === 'error') return <>{children}</>

  const state = ent.data.features[feature]
  if (!state || state.allowed) return <>{children}</>

  const reason: PaywallReason = state.reason ?? 'general_upgrade'
  return (
    <div style={{ padding: '24px 20px 60px' }}>
      {title && (
        <div style={{ maxWidth: 460, margin: '0 auto' }}>
          <h1 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>{title}</h1>
          {description && <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 6, lineHeight: 1.6 }}>{description}</p>}
        </div>
      )}
      <Paywall
        variant="inline"
        reason={reason}
        source={`gate_${feature}`}
        feature={state.label}
        context={{ ...context, used: state.used, remaining: state.remaining, trialDays: ent.data.trialDays }}
      />
    </div>
  )
}
