'use client'
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { captureAcquisition } from '@/lib/acquisition'
import { track } from '@/lib/analytics'

// Remembers why the visitor came (first landing page, source, and what they wanted) for signup and onboarding.
// Stores only a short label. Never personal data, and nothing is sent anywhere from here except an anonymous event.
export function AcquisitionCapture() {
  const pathname = usePathname()
  useEffect(() => {
    if (!pathname) return
    const isApp = /^\/(dashboard|account|onboarding|resume|tracker|recruiter|tools|jobs|progress|report|analyze|roleplay|live-coach)(\/|$)/.test(pathname)
    const isAuth = /^\/(login|signup|forgot-password|reset-password)(\/|$)/.test(pathname)
    if (isApp || isAuth) return
    const rec = captureAcquisition(pathname)
    track('landing_page_viewed', { path: pathname.slice(0, 60) }, { dedupeKey: pathname })
    track('acquisition_source_identified', { source: rec.source }, { dedupeKey: 'source' })
  }, [pathname])
  return null
}
