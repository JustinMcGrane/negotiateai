'use client'
import { useCallback, useEffect, useState } from 'react'
import type { FeatureId, PaywallReason } from './policy'

export interface ClientFeatureState {
  allowed: boolean
  remaining: number | null
  limit: number | null
  used: number
  period: 'lifetime' | 'monthly' | null
  reason: PaywallReason | null
  label: string
}

export interface ClientEntitlements {
  authenticated: boolean
  plan: 'free' | 'pro'
  isPro: boolean
  legacy?: boolean
  features: Partial<Record<FeatureId, ClientFeatureState>>
  jobApplications?: { used: number; limit: number | null }
  trialDays: number
}

type State =
  | { status: 'loading'; data: null }
  | { status: 'ready'; data: ClientEntitlements }
  | { status: 'error'; data: null }

let inflight: Promise<ClientEntitlements> | null = null

function load(): Promise<ClientEntitlements> {
  if (!inflight) {
    inflight = fetch('/api/entitlements', { cache: 'no-store' })
      .then(r => { if (!r.ok) throw new Error(`entitlements ${r.status}`); return r.json() as Promise<ClientEntitlements> })
      .finally(() => { setTimeout(() => { inflight = null }, 0) })
  }
  return inflight
}

// Reads what the server says the user can do. A failed lookup is reported as 'error' (never silently treated as "free"),
// so a temporary network problem cannot lock a paying customer out of the UI. The server enforces access regardless.
export function useEntitlements() {
  const [state, setState] = useState<State>({ status: 'loading', data: null })

  const refresh = useCallback(() => {
    load()
      .then(data => setState({ status: 'ready', data }))
      .catch(() => setState({ status: 'error', data: null }))
  }, [])

  useEffect(() => { refresh() }, [refresh])

  return { ...state, refresh }
}
