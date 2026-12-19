import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight } from 'lucide-react'
import { LandingNav } from '@/components/negotiate/LandingNav'

export const metadata: Metadata = {
  title: 'Page not found | Hayven',
  description: 'The page you are looking for does not exist or has been moved.',
}

export default function NotFound() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#fff' }}>
      <header
        className="marketing-header"
        style={{
          borderBottom: '0.5px solid #e5e7eb',
          padding: '0 32px',
          height: 60,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          position: 'sticky',
          top: 0,
          background: '#fff',
          zIndex: 50,
        }}
      >
        <Link href="/" style={{ display: 'flex', alignItems: 'center' }}>
          <Image src="/logo.svg" alt="Hayven" width={190} height={52} style={{ objectFit: 'contain' }} priority />
        </Link>
        <LandingNav />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Link href="/login" style={{ fontSize: 14, color: '#6b7280', textDecoration: 'none', padding: '7px 14px', whiteSpace: 'nowrap' }}>
            Sign in
          </Link>
          <Link
            href="/signup"
            style={{
              fontSize: 14,
              fontWeight: 700,
              background: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)',
              color: '#fff',
              textDecoration: 'none',
              padding: '8px 16px',
              borderRadius: 8,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              whiteSpace: 'nowrap',
            }}
          >
            Get Started Free <ArrowRight size={14} />
          </Link>
        </div>
      </header>

      <main
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#f8fafc',
          padding: '48px 24px',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 72, fontWeight: 900, color: '#e2e8f0', lineHeight: 1 }}>404</div>
        <h1 style={{ fontSize: 20, fontWeight: 700, color: '#0f172a', marginTop: 16, marginBottom: 8 }}>
          Page not found
        </h1>
        <p style={{ fontSize: 14, color: '#64748b', marginBottom: 32, maxWidth: 360, lineHeight: 1.6 }}>
          The page you are looking for does not exist or has been moved.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
          <Link
            href="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#2D6EA8',
              color: '#fff',
              padding: '11px 22px',
              borderRadius: 9,
              fontSize: 14,
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            Back to homepage
          </Link>
          <Link
            href="/dashboard"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#fff',
              color: '#0f172a',
              padding: '11px 22px',
              borderRadius: 9,
              fontSize: 14,
              fontWeight: 600,
              textDecoration: 'none',
              border: '1px solid #cbd5e1',
            }}
          >
            Go to dashboard
          </Link>
        </div>
      </main>
    </div>
  )
}
