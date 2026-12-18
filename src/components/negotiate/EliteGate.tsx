'use client'
import type { ReactNode } from 'react'
import { FeatureGate } from '@/components/negotiate/FeatureGate'
import type { FeatureId } from '@/lib/entitlements/policy'

// Kept for existing imports; uses the same central entitlement system as ProGate.
export function EliteGate({ children, feature = 'career_plan', title, description }: { children: ReactNode; feature?: FeatureId; title?: string; description?: string }) {
  return <FeatureGate feature={feature} title={title} description={description}>{children}</FeatureGate>
}
