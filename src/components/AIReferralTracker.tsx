'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import posthog from 'posthog-js'

// Known AI assistant referrer domains
const AI_REFERRERS: Record<string, string> = {
  'chatgpt.com': 'ChatGPT',
  'chat.openai.com': 'ChatGPT',
  'perplexity.ai': 'Perplexity',
  'gemini.google.com': 'Google Gemini',
  'bard.google.com': 'Google Gemini',
  'copilot.microsoft.com': 'Microsoft Copilot',
  'bing.com': 'Microsoft Copilot',
  'claude.ai': 'Claude',
  'you.com': 'You.com',
  'phind.com': 'Phind',
  'poe.com': 'Poe',
}

function detectAIReferrer(referrer: string): string | null {
  if (!referrer) return null
  try {
    const hostname = new URL(referrer).hostname.replace('www.', '')
    for (const [domain, name] of Object.entries(AI_REFERRERS)) {
      if (hostname === domain || hostname.endsWith('.' + domain)) return name
    }
  } catch {}
  return null
}

export function AIReferralTracker() {
  const pathname = usePathname()

  useEffect(() => {
    const referrer = document.referrer
    const aiSource = detectAIReferrer(referrer)

    if (!aiSource) return

    // Store in sessionStorage so we can attribute conversions later
    try {
      if (!sessionStorage.getItem('ai_referral_source')) {
        sessionStorage.setItem('ai_referral_source', aiSource)
        sessionStorage.setItem('ai_referral_landing_page', pathname)
        sessionStorage.setItem('ai_referral_timestamp', new Date().toISOString())
      }
    } catch {}

    // Track in PostHog
    posthog.capture('ai_referral_visit', {
      ai_source: aiSource,
      referrer_url: referrer,
      landing_page: pathname,
    })

    // Set a super property so all subsequent events carry the AI source
    posthog.register({ ai_referral_source: aiSource })
  }, [pathname])

  return null
}
