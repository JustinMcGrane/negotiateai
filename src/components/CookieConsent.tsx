'use client'

import { useEffect, useRef, useState } from 'react'

declare global {
  interface Window {
    $crisp?: unknown[]
  }
}

function setBannerMetrics(visible: boolean, height: number) {
  const root = document.documentElement
  if (visible) {
    root.classList.add('cookie-banner-open')
    root.style.setProperty('--cookie-banner-height', `${height}px`)
  } else {
    root.classList.remove('cookie-banner-open')
    root.style.setProperty('--cookie-banner-height', '0px')
  }
}

function offsetCrisp(visible: boolean, height: number) {
  try {
    window.$crisp = window.$crisp || []
    // Keep the launcher above the cookie bar so Accept/Decline stay clickable.
    const offset = visible ? Math.max(16, Math.round(height) + 12) : 16
    window.$crisp.push(['config', 'position:reverse', [false]])
    window.$crisp.push(['config', 'container:index', [9990]])
    const nodes = document.querySelectorAll<HTMLElement>('.crisp-client .cc-1xry, .crisp-client .cc-kxkl, .crisp-client [data-id="chat-closed"]')
    nodes.forEach((el) => {
      el.style.setProperty('bottom', `${offset}px`, 'important')
    })
  } catch {
    /* Crisp is optional and may not have loaded yet. */
  }
}

export function CookieConsent({ onConsent }: { onConsent: (granted: boolean) => void }) {
  const [visible, setVisible] = useState(false)
  const bannerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const stored = localStorage.getItem('cookie-consent')
    if (!stored) {
      setVisible(true)
    } else {
      onConsent(stored === 'granted')
    }
  }, [onConsent])

  useEffect(() => {
    if (!visible) {
      setBannerMetrics(false, 0)
      offsetCrisp(false, 0)
      return
    }

    const update = () => {
      const height = Math.ceil(bannerRef.current?.getBoundingClientRect().height ?? 0)
      setBannerMetrics(true, height)
      offsetCrisp(true, height)
    }

    update()
    const observer = new ResizeObserver(update)
    if (bannerRef.current) observer.observe(bannerRef.current)
    window.addEventListener('resize', update)
    const crispTimer = window.setInterval(update, 800)
    const stopTimer = window.setTimeout(() => window.clearInterval(crispTimer), 8000)

    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
      window.clearInterval(crispTimer)
      window.clearTimeout(stopTimer)
      setBannerMetrics(false, 0)
      offsetCrisp(false, 0)
    }
  }, [visible])

  function accept() {
    localStorage.setItem('cookie-consent', 'granted')
    onConsent(true)
    setVisible(false)
  }

  function decline() {
    localStorage.setItem('cookie-consent', 'declined')
    onConsent(false)
    setVisible(false)
  }

  if (!visible) return null

  return (
    <div
      ref={bannerRef}
      className="cookie-consent-banner"
      role="dialog"
      aria-label="Cookie consent"
      aria-live="polite"
    >
      <p className="cookie-consent-copy">
        We use cookies to improve your experience and measure performance.
        See our <a href="/privacy">Privacy Policy</a>.
      </p>
      <div className="cookie-consent-actions">
        <button type="button" onClick={decline} className="cookie-consent-decline">Decline</button>
        <button type="button" onClick={accept} className="cookie-consent-accept">Accept</button>
      </div>
    </div>
  )
}
