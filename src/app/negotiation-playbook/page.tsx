import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight, CheckCircle, BookOpen, Map, Layers } from 'lucide-react'
import { LandingNav } from '@/components/negotiate/LandingNav'

export const metadata: Metadata = {
  title: 'Salary Negotiation Playbook — Your Step-by-Step Strategy | Hayven',
  description: 'Stop winging it. Get a personalized negotiation strategy built for your exact offer — what to say at each stage, how to handle pushback, and when to push for more. Included with Pro.',
  alternates: { canonical: 'https://www.gethayven.com/negotiation-playbook' },
  openGraph: {
    title: 'Salary Negotiation Playbook — Your Step-by-Step Strategy | Hayven',
    description: 'A personalized negotiation strategy for your exact offer. Know what to say at every stage.',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Hayven' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Salary Negotiation Playbook | Hayven',
    description: 'Get a personalized salary negotiation playbook. Know your number, timing, and exact strategy.',
    images: ['/opengraph-image'],
  },
}

const benefits = [
  { icon: Map, title: 'Stage-by-stage strategy', desc: 'Know exactly what to do from the moment you get the offer through final sign-off — nothing left to chance.' },
  { icon: Layers, title: 'Built for your situation', desc: 'Your playbook is tailored to your role, company type, leverage, and goals — not a generic checklist.' },
  { icon: BookOpen, title: 'Everything in one place', desc: 'Scripts, timing, priorities, and fallback positions — all organized so you can execute without scrambling.' },
]

const steps = [
  { number: '01', title: 'Tell us about your situation', desc: 'Share where you are in the process, what you have in hand, and what you\'re trying to get.' },
  { number: '02', title: 'Get your custom playbook', desc: 'Receive a tailored negotiation strategy with stage-by-stage actions and decision points.' },
  { number: '03', title: 'Execute with confidence', desc: 'Follow the playbook through the process — knowing what to do next at every step.' },
]

const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'What is a salary negotiation playbook?',
      acceptedAnswer: { '@type': 'Answer', text: 'A salary negotiation playbook is a step-by-step strategy document tailored to your specific offer, role, and situation. It covers what to say at each stage of the negotiation, how to handle pushback, when to push further, and when to accept. Hayven\'s AI generates a personalized playbook based on your offer details.' },
    },
    {
      '@type': 'Question',
      name: 'What are the stages of salary negotiation?',
      acceptedAnswer: { '@type': 'Answer', text: 'The main stages are: (1) Research — establish your market rate and target number. (2) Initial response — express enthusiasm while buying time to evaluate. (3) Counter — present your number with market data. (4) Pushback handling — respond to objections like "we\'re at the top of the band." (5) Final close — accept, counter once more, or walk away with clarity.' },
    },
    {
      '@type': 'Question',
      name: 'How do I know when to stop negotiating?',
      acceptedAnswer: { '@type': 'Answer', text: 'Stop when you\'ve reached your walk-away number, when the company has moved to their true ceiling (usually after 2–3 counter rounds), or when further pushing risks the relationship without meaningful gain. A good rule: once the gap is under $5K on a $100K+ offer, consider whether total comp improvements (equity, signing bonus, PTO) close the gap instead.' },
    },
  ],
}

const schema = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Salary Negotiation Playbook',
  url: 'https://www.gethayven.com/negotiation-playbook',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  offers: { '@type': 'Offer', price: '20', priceCurrency: 'USD', description: 'Included with Hayven Pro' },
  description: 'Get a personalized salary negotiation playbook. Stage-by-stage strategy, scripts, and decision points built for your exact situation.',
}

export default function NegotiationPlaybookPage() {
  return (
    <div style={{ background: '#fff', minHeight: '100vh' }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <header className="tool-landing-header" style={{ borderBottom: '0.5px solid #e5e7eb', padding: '0 32px', height: 60, display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: '#fff', zIndex: 50 }}>
        <Link href="/" style={{ display: 'flex', alignItems: 'center' }}><Image src="/logo.svg" alt="Hayven" width={190} height={52} style={{ objectFit: 'contain' }} priority /></Link>
        <LandingNav />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Link href="/login" prefetch={true} style={{ fontSize: 14, color: '#6b7280', textDecoration: 'none', padding: '7px 14px' }}>Sign in</Link>
          <Link href="/signup" style={{ fontSize: 14, fontWeight: 700, background: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)', color: '#fff', textDecoration: 'none', padding: '8px 18px', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 6, boxShadow: '0 3px 10px rgba(239,68,68,0.3)' }}>Get Started Free <ArrowRight size={14} /></Link>
        </div>
      </header>

      <section style={{ maxWidth: 900, margin: '0 auto', padding: '56px 24px 72px', textAlign: 'center' }}>
        <h1 style={{ fontSize: 'clamp(36px, 6.5vw, 76px)', fontWeight: 800, lineHeight: 1.12, letterSpacing: '-0.03em', marginBottom: 24, color: '#0f172a' }}>
          Your complete strategy,<br /><span style={{ color: '#4169E1' }}>start to finish.</span>
        </h1>
        <p style={{ fontSize: 18, color: '#475569', lineHeight: 1.7, maxWidth: 560, margin: '0 auto 40px' }}>
          Get a step-by-step negotiation playbook built for your exact situation — so you know what to do at every stage of the offer process.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 48 }}>
          <Link href="/signup" style={{ height: 48, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0 28px', background: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)', color: '#fff', borderRadius: 10, fontSize: 15, fontWeight: 700, textDecoration: 'none', boxShadow: '0 3px 10px rgba(239,68,68,0.3)' }}>Get Started Free <ArrowRight size={15} /></Link>
        </div>
        <div style={{ display: 'flex', gap: 24, justifyContent: 'center', flexWrap: 'wrap' }}>
          {['Tailored to your situation', 'Stage-by-stage actions', 'Included with Pro'].map(t => (
            <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#64748b' }}><CheckCircle size={14} color="#16a34a" />{t}</div>
          ))}
        </div>
      </section>

      <section style={{ background: '#f8fafc', borderTop: '0.5px solid #e5e7eb', borderBottom: '0.5px solid #e5e7eb', padding: '72px 24px' }}>
        <div style={{ maxWidth: 960, margin: '0 auto' }}>
          <h2 style={{ fontSize: 'clamp(22px, 3.5vw, 34px)', fontWeight: 800, letterSpacing: '-0.02em', color: '#0f172a', textAlign: 'center', marginBottom: 12 }}>Winging it is how you leave money behind.</h2>
          <p style={{ fontSize: 16, color: '#64748b', textAlign: 'center', maxWidth: 520, margin: '0 auto 56px' }}>The best negotiators don&apos;t wing it. They follow a plan they built before the call.</p>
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

      <section style={{ maxWidth: 800, margin: '0 auto', padding: '72px 24px' }}>
        <h2 style={{ fontSize: 'clamp(22px, 3.5vw, 34px)', fontWeight: 800, letterSpacing: '-0.02em', color: '#0f172a', textAlign: 'center', marginBottom: 56 }}>How it works</h2>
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

      <section style={{ maxWidth: 800, margin: '0 auto', padding: '48px 24px' }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', marginBottom: 20 }}>Related tools</h2>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {[
            { href: '/counter-offer-builder', label: 'Counter-Offer Builder' },
            { href: '/objection-handler', label: 'Objection Handler' },
            { href: '/negotiation-simulator', label: 'Negotiation Simulator' },
            { href: '/compensation-analyzer', label: 'Compensation Analyzer' },
          ].map(({ href, label }) => (
            <Link key={href} href={href} style={{ fontSize: 13, color: '#4169E1', textDecoration: 'none', border: '1px solid #dbeafe', borderRadius: 8, padding: '6px 14px', background: '#eff6ff' }}>{label}</Link>
          ))}
        </div>
      </section>

      <section style={{ background: '#0f172a', padding: '72px 24px', textAlign: 'center' }}>
        <h2 style={{ fontSize: 'clamp(24px, 4vw, 38px)', fontWeight: 800, color: '#fff', letterSpacing: '-0.02em', marginBottom: 16 }}>Go into your negotiation with a plan.</h2>
        <p style={{ fontSize: 16, color: '#94a3b8', maxWidth: 480, margin: '0 auto 36px' }}>Included with Pro. Create a free account to get started — no credit card required.</p>
        <Link href="/signup" style={{ height: 50, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0 32px', background: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)', color: '#fff', borderRadius: 10, fontSize: 15, fontWeight: 700, textDecoration: 'none', boxShadow: '0 3px 10px rgba(239,68,68,0.3)' }}>Get Started Free <ArrowRight size={15} /></Link>
      </section>

      <footer style={{ borderTop: '0.5px solid #e5e7eb', padding: '32px 24px', display: 'flex', justifyContent: 'center', gap: 24 }}>
        {[{ href: '/login', label: 'Sign in' }, { href: '/signup', label: 'Sign up' }].map(({ href, label }) => (
          <Link key={href} href={href} prefetch={true} style={{ fontSize: 13, color: '#64748b', textDecoration: 'none' }}>{label}</Link>
        ))}
      </footer>
    </div>
  )
}
