import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight } from 'lucide-react'

export const metadata: Metadata = {
  openGraph: {
    siteName: 'Hayven',
    images: [{ url: 'https://www.gethayven.com/opengraph-image', width: 1200, height: 630, alt: 'Hayven' }],
  },
  twitter: {
    card: 'summary_large_image',
    site: '@gethayven',
    images: ['/opengraph-image'],
  },
}

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ background: '#fff', minHeight: '100vh', overflowX: 'hidden' }}>
      <header className="marketing-header" style={{
        borderBottom: '0.5px solid #e5e7eb',
        padding: '0 16px', height: 60,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        position: 'sticky', top: 0, background: '#fff', zIndex: 50, gap: 8,
      }}>
        <Link href="/" style={{ display: 'flex', alignItems: 'center', minWidth: 0 }}>
          <Image src="/logo.svg" alt="Hayven" width={150} height={42} style={{ objectFit: 'contain', maxWidth: '100%', height: 'auto' }} priority />
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <Link href="/login" style={{ fontSize: 14, color: '#6b7280', textDecoration: 'none', padding: '7px 10px' }}>Sign in</Link>
          <Link href="/signup" style={{
            fontSize: 14, fontWeight: 700,
            background: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)',
            color: '#fff',
            textDecoration: 'none', padding: '8px 14px', borderRadius: 8,
            display: 'flex', alignItems: 'center', gap: 6,
            boxShadow: '0 3px 10px rgba(239,68,68,0.3)',
          }}>Get Started Free <ArrowRight size={14} /></Link>
        </div>
      </header>
      <main style={{ maxWidth: 900, margin: '0 auto', padding: '48px 16px 96px' }}>
        {children}
      </main>
      <footer style={{ borderTop: '0.5px solid #e5e7eb', padding: '32px 16px', textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 24, flexWrap: 'wrap' }}>
          <Link href="/" style={{ fontSize: 13, color: '#94a3b8', textDecoration: 'none' }}>Home</Link>
          <Link href="/about" style={{ fontSize: 13, color: '#94a3b8', textDecoration: 'none' }}>About</Link>
          <Link href="/pricing" style={{ fontSize: 13, color: '#94a3b8', textDecoration: 'none' }}>Pricing</Link>
          <Link href="/privacy" style={{ fontSize: 13, color: '#94a3b8', textDecoration: 'none' }}>Privacy</Link>
        </div>
      </footer>
    </div>
  )
}
