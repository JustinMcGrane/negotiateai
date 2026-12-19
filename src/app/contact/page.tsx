import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Contact Hayven | Support',
  description: 'Contact Hayven support for account, billing, privacy, or product questions. Email the team and we will get back to you as soon as we can.',
  alternates: { canonical: 'https://www.gethayven.com/contact' },
  openGraph: {
    title: 'Contact Hayven | Support',
    description: 'Contact Hayven support for account, billing, privacy, or product questions.',
    url: 'https://www.gethayven.com/contact',
    type: 'website',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Hayven' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Contact Hayven | Support',
    description: 'Contact Hayven support for account, billing, privacy, or product questions.',
    images: ['/opengraph-image'],
  },
}

export default function ContactPage() {
  return (
    <div style={{ minHeight: '100vh', background: '#fff', padding: '60px 16px' }}>
      <div style={{ maxWidth: 680, margin: '0 auto' }}>
        <Link href="/" style={{ fontSize: 13, color: '#64748b', textDecoration: 'none', display: 'block', marginBottom: 40 }}>← Back to Hayven</Link>
        <h1 style={{ fontSize: 32, fontWeight: 700, color: '#0f172a', letterSpacing: '-0.02em', marginBottom: 8 }}>Contact</h1>
        <p style={{ fontSize: 14, color: '#94a3b8', marginBottom: 48 }}>We read every message and reply by email.</p>

        <div style={{ fontSize: 15, lineHeight: 1.8, color: '#334155' }}>
          <p style={{ marginBottom: 16 }}>
            For account, billing, privacy, or product questions, email{' '}
            <a href="mailto:hello@gethayven.com" style={{ color: '#4169E1' }}>hello@gethayven.com</a>.
          </p>
          <p style={{ marginBottom: 16 }}>
            Privacy and data-deletion requests are handled at the same address. See the{' '}
            <Link href="/privacy" style={{ color: '#4169E1' }}>Privacy Policy</Link>
            {' '}and{' '}
            <Link href="/terms" style={{ color: '#4169E1' }}>Terms of Service</Link>
            {' '}for more detail.
          </p>
        </div>
      </div>
    </div>
  )
}
