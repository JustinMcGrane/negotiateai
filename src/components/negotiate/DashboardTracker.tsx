'use client'
import { useEffect } from 'react'
import { track } from '@/lib/analytics'

// Reports a dashboard view without sending anything personal. Includes the audience type and whether chat allowance remains.
export function DashboardTracker({ mode, remainingChat, isPro }: { mode: string; remainingChat: number | null; isPro: boolean }) {
  useEffect(() => {
    track('dashboard_viewed', { dashboard_mode: mode, subscription_tier: isPro ? 'pro' : 'free', free_chat_remaining: remainingChat }, { dedupeKey: 'dashboard' })
    try {
      const key = 'hayven_last_visit'
      const last = Number(localStorage.getItem(key) ?? 0)
      const now = Date.now()
      if (last && now - last > 12 * 60 * 60 * 1000) track('returning_user', { days_since_last: Math.floor((now - last) / 86400000) }, { dedupeKey: 'returning' })
      localStorage.setItem(key, String(now))
    } catch { /* storage unavailable */ }
  }, [mode, remainingChat, isPro])
  return null
}
