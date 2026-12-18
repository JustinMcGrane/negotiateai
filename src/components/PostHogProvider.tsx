'use client'
import { useEffect } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import posthog from 'posthog-js'
import { createClient } from '@/lib/supabase/client'
import { getConsent } from '@/lib/analytics'

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Respect the cookie banner: no storage until granted, and nothing at all if declined.
    const consent = getConsent()
    posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com',
      person_profiles: 'identified_only',
      capture_pageview: false,
      persistence: consent === 'granted' ? 'localStorage+cookie' : 'memory',
      opt_out_capturing_by_default: consent === 'declined',
    })

    const supabase = createClient()
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        // Internal user id only. Never send email addresses or other personal data to analytics.
        posthog.identify(session.user.id)
      } else {
        posthog.reset()
      }
    })
    return () => subscription.unsubscribe()
  }, [])

  return <>{children}</>
}

export function PostHogPageview() {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  useEffect(() => {
    if (pathname && getConsent() !== 'declined') {
      // Path only: query strings can carry user-specific values.
      posthog.capture('$pageview', { $current_url: window.location.origin + window.location.pathname })
    }
  }, [pathname, searchParams])

  return null
}
