import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight, CheckCircle, LayoutDashboard, Bell, TrendingUp } from 'lucide-react'
import { LandingNav } from '@/components/negotiate/LandingNav'

export const metadata: Metadata = {
  title: 'Free Job Application Tracker | Hayven',
  description: 'Stop losing offers in your inbox. Track every application, follow-up, and interview in one place — see exactly where you stand with each role. Free.',
  alternates: { canonical: 'https://www.gethayven.com/job-tracker' },
  openGraph: {
    title: 'Free Job Application Tracker | Hayven',
    description: 'Track every application and follow-up in one view. Know exactly where each opportunity stands.',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Hayven' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Job Application Tracker | Hayven',
    description: 'Track every job application in one place. Stay organized and follow up at the right time.',
    images: ['/opengraph-image'],
  },
}

const benefits = [
  {
    icon: LayoutDashboard,
    title: 'One view for every application',
    desc: 'Track every role you have applied to — status, company, stage, and next steps — all in one clean dashboard.',
  },
  {
    icon: Bell,
    title: 'Never miss a follow-up',
    desc: 'Know exactly when to follow up and what to say. Stop losing offers to silence because you forgot to check in.',
  },
  {
    icon: TrendingUp,
    title: 'See what is working',
    desc: 'Spot patterns across your pipeline. Which roles are converting to interviews? Where are you stalling? Fix it fast.',
  },
]

const steps = [
  { number: '01', title: 'Add your applications', desc: 'Log any role you have applied to or plan to apply to. Takes ten seconds per entry.' },
  { number: '02', title: 'Track every stage', desc: 'Move applications through stages — Applied, Phone Screen, Interview, Offer, Rejected — as you hear back.' },
  { number: '03', title: 'Stay ahead of the process', desc: 'See everything at a glance and know exactly what action to take next on every open opportunity.' },
]

const schema = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Job Application Tracker',
  url: 'https://www.gethayven.com/job-tracker',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  description: 'Free job application tracker. Track every application, follow-up, and interview in one place.',
}

export default function JobTrackerPage() {
  return (
    <div style={{ background: '#fff', minHeight: '100vh' }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />

      {/* Header */}
      <header style={{
        borderBottom: '0.5px solid #e5e7eb',
        padding: '0 32px', height: 60,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        position: 'sticky', top: 0, background: '#fff', zIndex: 50,
      }}>
        <Link href="/" style={{ display: 'flex', alignItems: 'center' }}>
          <Image src="/logo.svg" alt="Hayven" width={190} height={52} style={{ objectFit: 'contain' }} priority />
        </Link>
        <LandingNav />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Link href="/login" prefetch={true} style={{ fontSize: 14, color: '#6b7280', textDecoration: 'none', padding: '7px 14px' }}>
            Sign in
          </Link>
          <Link href="/signup" style={{
            fontSize: 14, fontWeight: 700,
            background: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)',
            color: '#fff',
            textDecoration: 'none', padding: '8px 18px', borderRadius: 8,
            display: 'flex', alignItems: 'center', gap: 6,
            boxShadow: '0 3px 10px rgba(239,68,68,0.3)',
          }}>Get Started Free <ArrowRight size={14} /></Link>
        </div>
      </header>

      {/* Hero */}
      <section style={{ maxWidth: 900, margin: '0 auto', padding: '56px 24px 72px', textAlign: 'center' }}>
        <h1 style={{
          fontSize: 'clamp(36px, 6.5vw, 76px)',
          fontWeight: 800, lineHeight: 1.12,
          letterSpacing: '-0.03em', marginBottom: 24, color: '#0f172a',
          whiteSpace: 'nowrap',
        }}>
          Your job search,<br />
          <span style={{ color: '#4169E1' }}>finally under control.</span>
        </h1>

        <p style={{
          fontSize: 18, color: '#475569', lineHeight: 1.7,
          maxWidth: 560, margin: '0 auto 40px',
        }}>
          Track every application in one place. Know where you stand, what comes next, and which opportunities are worth your energy.
        </p>

        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 48 }}>
          <Link href="/signup" style={{
            height: 48, display: 'inline-flex', alignItems: 'center', gap: 8,
            padding: '0 28px',
            background: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)',
            color: '#fff',
            borderRadius: 10, fontSize: 15, fontWeight: 700, textDecoration: 'none',
            boxShadow: '0 3px 10px rgba(239,68,68,0.3)',
          }}>
            Get Started Free <ArrowRight size={15} />
          </Link>
        </div>

        <div style={{ display: 'flex', gap: 24, justifyContent: 'center', flexWrap: 'wrap' }}>
          {['Free to use', 'No spreadsheets needed', 'Set up in minutes'].map(t => (
            <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#64748b' }}>
              <CheckCircle size={14} color="#16a34a" />
              {t}
            </div>
          ))}
        </div>
      </section>

      {/* Benefits */}
      <section style={{ background: '#f8fafc', borderTop: '0.5px solid #e5e7eb', borderBottom: '0.5px solid #e5e7eb', padding: '72px 24px' }}>
        <div style={{ maxWidth: 960, margin: '0 auto' }}>
          <h2 style={{ fontSize: 'clamp(22px, 3.5vw, 34px)', fontWeight: 800, letterSpacing: '-0.02em', color: '#0f172a', textAlign: 'center', marginBottom: 12 }}>
            Stop managing your job search from memory.
          </h2>
          <p style={{ fontSize: 16, color: '#64748b', textAlign: 'center', maxWidth: 520, margin: '0 auto 56px' }}>
            Most candidates lose offers because they lose track. A single dashboard changes that.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 24 }}>
            {benefits.map(b => (
              <div key={b.title} style={{ background: '#fff', border: '0.5px solid #e5e7eb', borderRadius: 14, padding: '28px 24px' }}>
                <b.icon size={18} color="#94a3b8" style={{ marginBottom: 16 }} />
                <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>{b.title}</div>
                <div style={{ fontSize: 14, color: '#64748b', lineHeight: 1.65 }}>{b.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section style={{ maxWidth: 800, margin: '0 auto', padding: '72px 24px' }}>
        <h2 style={{ fontSize: 'clamp(22px, 3.5vw, 34px)', fontWeight: 800, letterSpacing: '-0.02em', color: '#0f172a', textAlign: 'center', marginBottom: 56 }}>
          How it works
        </h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
          {steps.map((s, i) => (
            <div key={s.number} style={{ display: 'flex', gap: 24, alignItems: 'flex-start' }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: '#94a3b8', minWidth: 32, paddingTop: 2 }}>{s.number}</div>
              <div style={{ flex: 1, paddingBottom: i < steps.length - 1 ? 32 : 0, borderBottom: i < steps.length - 1 ? '0.5px solid #e5e7eb' : 'none' }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>{s.title}</div>
                <div style={{ fontSize: 14, color: '#64748b', lineHeight: 1.65 }}>{s.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section style={{ background: '#0f172a', padding: '72px 24px', textAlign: 'center' }}>
        <h2 style={{ fontSize: 'clamp(24px, 4vw, 38px)', fontWeight: 800, color: '#fff', letterSpacing: '-0.02em', marginBottom: 16 }}>
          Your next offer is in your pipeline right now.
        </h2>
        <p style={{ fontSize: 16, color: '#94a3b8', maxWidth: 480, margin: '0 auto 36px' }}>
          Start tracking today and stop letting opportunities fall through the cracks.
        </p>
        <Link href="/signup" style={{
          height: 50, display: 'inline-flex', alignItems: 'center', gap: 8,
          padding: '0 32px',
          background: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)',
          color: '#fff',
          borderRadius: 10, fontSize: 15, fontWeight: 700, textDecoration: 'none',
          boxShadow: '0 3px 10px rgba(239,68,68,0.3)',
        }}>
          Get Started Free <ArrowRight size={15} />
        </Link>
      </section>

      {/* Footer */}
      <footer style={{ borderTop: '0.5px solid #e5e7eb', padding: '32px 24px', display: 'flex', justifyContent: 'center', gap: 24, flexWrap: 'wrap' }}>
        {[{ href: '/login', label: 'Sign in' }, { href: '/signup', label: 'Sign up' }].map(({ href, label }) => (
          <Link key={href} href={href} prefetch={true} style={{ fontSize: 13, color: '#64748b', textDecoration: 'none' }}>{label}</Link>
        ))}
      </footer>
    </div>
  )
}
