import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight, CheckCircle, Mic, BarChart2, RefreshCw } from 'lucide-react'
import { LandingNav } from '@/components/negotiate/LandingNav'

export const metadata: Metadata = {
  title: 'Salary Negotiation Practice with AI | Hayven',
  description: 'Practice negotiating before the real call. Run realistic scenarios against an AI recruiter, get scored feedback on every response, and walk in knowing exactly what to say.',
  alternates: { canonical: 'https://www.gethayven.com/negotiation-simulator' },
  openGraph: {
    title: 'Salary Negotiation Practice with AI | Hayven',
    description: 'Practice against an AI recruiter before the real call. Scored feedback on every response. Included with Pro.',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Hayven' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Salary Negotiation Practice Tool | Hayven',
    description: 'Practice salary negotiation with an AI coach. Run real scenarios, get feedback, and build confidence.',
    images: ['/opengraph-image'],
  },
}

const benefits = [
  { icon: Mic, title: 'Realistic AI coach', desc: 'Practice against a recruiter who pushes back, throws objections, and responds like a real hiring manager.' },
  { icon: BarChart2, title: 'Scored debrief', desc: 'Get a score and specific feedback on every session — what landed, what fell flat, and what to do differently.' },
  { icon: RefreshCw, title: 'Run it as many times as you need', desc: 'Repetition builds confidence. Run the same scenario until the silence after your ask stops feeling threatening.' },
]

const steps = [
  { number: '01', title: 'Set up your scenario', desc: 'Tell us about your role, the offer you received, and your target number.' },
  { number: '02', title: 'Practice the conversation', desc: 'Negotiate with Sarah, our AI coach, in a realistic back-and-forth simulation.' },
  { number: '03', title: 'Get your debrief', desc: 'See your score, what worked, what didn\'t, and specific lines to improve for next time.' },
]

const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'How do I practice salary negotiation?',
      acceptedAnswer: { '@type': 'Answer', text: 'The best way to practice salary negotiation is through realistic role-play with feedback. Run the conversation out loud — state your number, handle the recruiter\'s response, and practice the silence. Hayven\'s Negotiation Simulator lets you practice against an AI recruiter who responds like a real hiring manager, then gives you a score and specific feedback on what to improve.' },
    },
    {
      '@type': 'Question',
      name: 'What do you say when negotiating salary on the phone?',
      acceptedAnswer: { '@type': 'Answer', text: 'State your number clearly: "I\'m really excited about this role. Based on my research into market rates for this position in [city], I was expecting something closer to $X. Is there flexibility there?" Then go quiet and let them respond. The silence after your ask is uncomfortable but essential — filling it with qualifications weakens your position.' },
    },
    {
      '@type': 'Question',
      name: 'How do I handle a recruiter who says the offer is firm?',
      acceptedAnswer: { '@type': 'Answer', text: '"The offer is firm" is usually a tactic, not a final answer. Respond: "I understand, and I really want to make this work. Is there any flexibility on the base, or could we look at a signing bonus or additional equity to close the gap?" If base truly cannot move, shifting the conversation to signing bonus or equity often unlocks room the recruiter has. Hayven\'s Objection Handler covers this and 20+ other recruiter responses with ready-to-use scripts.' },
    },
  ],
}

const schema = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Salary Negotiation Practice Simulator',
  url: 'https://www.gethayven.com/negotiation-simulator',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  offers: { '@type': 'Offer', price: '20', priceCurrency: 'USD', description: 'Included with Hayven Pro' },
  description: 'Practice salary negotiation with an AI recruiter. Get scored feedback on every response and walk into the real conversation confident.',
}

export default function NegotiationSimulatorPage() {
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
          Practice until<br /><span style={{ color: '#4169E1' }}>it feels easy.</span>
        </h1>
        <p style={{ fontSize: 18, color: '#475569', lineHeight: 1.7, maxWidth: 560, margin: '0 auto 40px' }}>
          Negotiate with a realistic AI coach, get scored feedback, and walk into the real conversation knowing exactly what to say.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 48 }}>
          <Link href="/signup" style={{ height: 48, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0 28px', background: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)', color: '#fff', borderRadius: 10, fontSize: 15, fontWeight: 700, textDecoration: 'none', boxShadow: '0 3px 10px rgba(239,68,68,0.3)' }}>Get Started Free <ArrowRight size={15} /></Link>
        </div>
        <div style={{ display: 'flex', gap: 24, justifyContent: 'center', flexWrap: 'wrap' }}>
          {['Realistic AI coach', 'Scored feedback', 'Included with Pro'].map(t => (
            <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#64748b' }}><CheckCircle size={14} color="#16a34a" />{t}</div>
          ))}
        </div>
      </section>

      <section style={{ background: '#f8fafc', borderTop: '0.5px solid #e5e7eb', borderBottom: '0.5px solid #e5e7eb', padding: '72px 24px' }}>
        <div style={{ maxWidth: 960, margin: '0 auto' }}>
          <h2 style={{ fontSize: 'clamp(22px, 3.5vw, 34px)', fontWeight: 800, letterSpacing: '-0.02em', color: '#0f172a', textAlign: 'center', marginBottom: 12 }}>The negotiation falls apart in the silence.</h2>
          <p style={{ fontSize: 16, color: '#64748b', textAlign: 'center', maxWidth: 520, margin: '0 auto 56px' }}>Most people know what to say. They freeze when the recruiter pushes back. Practice fixes that.</p>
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
            { href: '/interview-salary-coach', label: 'Interview Salary Coach' },
            { href: '/negotiation-playbook', label: 'Negotiation Playbook' },
          ].map(({ href, label }) => (
            <Link key={href} href={href} style={{ fontSize: 13, color: '#4169E1', textDecoration: 'none', border: '1px solid #dbeafe', borderRadius: 8, padding: '6px 14px', background: '#eff6ff' }}>{label}</Link>
          ))}
        </div>
      </section>

      <section style={{ background: '#0f172a', padding: '72px 24px', textAlign: 'center' }}>
        <h2 style={{ fontSize: 'clamp(24px, 4vw, 38px)', fontWeight: 800, color: '#fff', letterSpacing: '-0.02em', marginBottom: 16 }}>The real conversation is coming. Practice now.</h2>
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
