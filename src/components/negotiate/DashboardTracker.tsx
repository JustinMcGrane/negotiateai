'use client'
import { useEffect } from 'react'
import { setAnalyticsContext, track } from '@/lib/analytics'

interface Props {
  mode: string
  goal: string | null
  remainingChat: number | null
  isPro: boolean
  daysSinceSignup: number | null
  internal: boolean
}

// Reports a dashboard view and sets shared analytics context. Nothing personal: labels and counts only.
export function DashboardTracker({ mode, goal, remainingChat, isPro, daysSinceSignup, internal }: Props) {
  useEffect(() => {
    setAnalyticsContext({
      subscription_tier: isPro ? 'pro' : 'free',
      ...(goal ? { career_goal: goal } : {}),
      ...(daysSinceSignup !== null ? { days_since_signup: daysSinceSignup } : {}),
      ...(internal ? { internal_user: true } : {}),
    })
    track('dashboard_viewed', { dashboard_mode: mode, free_chat_remaining: remainingChat }, { dedupeKey: 'dashboard' })

    try {
      const now = Date.now()
      const last = Number(localStorage.getItem('hayven_last_visit') ?? 0)
      let sessions = Number(localStorage.getItem('hayven_session_count') ?? 0)
      // A new session starts after 30 minutes away.
      if (!last || now - last > 30 * 60 * 1000) {
        sessions += 1
        localStorage.setItem('hayven_session_count', String(sessions))
        if (sessions === 2) track('second_session_started', { days_since_first: daysSinceSignup }, { dedupeKey: 'second_session' })
        if (last && now - last > 12 * 60 * 60 * 1000) track('returning_user', { days_since_last: Math.floor((now - last) / 86400000) }, { dedupeKey: 'returning' })
      }
      localStorage.setItem('hayven_last_visit', String(now))
    } catch { /* storage unavailable */ }

    // Clicks on recommended actions (next step and plan items) are tagged data-rec in the page.
    function onClick(e: MouseEvent) {
      const el = (e.target as HTMLElement | null)?.closest?.('[data-rec]') as HTMLElement | null
      if (el) track('recommended_action_clicked', { source: 'dashboard', action: el.dataset.rec ?? '' })
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [mode, goal, remainingChat, isPro, daysSinceSignup, internal])
  return null
}
