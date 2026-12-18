'use client'
import type { ReactNode } from 'react'
import { FeatureGate } from '@/components/negotiate/FeatureGate'
import type { FeatureId } from '@/lib/entitlements/policy'

// Kept for existing imports. Gating now comes from the central entitlement system:
// pass the feature this page represents so free users with an unused allowance are not blocked.
export function ProGate({ children, feature = 'negotiation_tools', title, description }: { children: ReactNode; feature?: FeatureId; title?: string; description?: string }) {
  return <FeatureGate feature={feature} title={title} description={description}>{children}</FeatureGate>
}
