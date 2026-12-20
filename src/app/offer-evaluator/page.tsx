import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight, CheckCircle, Scale, AlertCircle, TrendingUp } from 'lucide-react'
import { LandingNav } from '@/components/negotiate/LandingNav'

export const metadata: Metadata = {
  title: 'Job Offer Evaluator — Score & Know What to Counter | Hayven',
  description: 'Is the offer good? Get a 0–100 score across salary, equity, benefits, and total comp. See exactly what\'s below market, what to push on, and what to say. Included with Pro.',
  alternates: { canonical: 'https://www.gethayven.com/offer-evaluator' },
  openGraph: {
    title: 'Job Offer Evaluator — Score & Know What to Counter | Hayven',
    description: 'Score any offer 0–100. See what\'s below market and exactly what to push on before you sign.',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Hayven' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Job Offer Evaluator | Hayven',
    description: 'Score any job offer instantly. Get red flags, total comp breakdown, and a clear counter strategy.',
    images: ['/opengraph-image'],
  },
}

const softwareSchema = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Job Offer Evaluator',
  url: 'https://www.gethayven.com/offer-evaluator',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  offers: { '@type': 'Offer', price: '20', priceCurrency: 'USD', description: 'Included with Hayven Pro' },
  description: 'Score any job offer 0–100 across salary, equity, bonus, and benefits. See what\'s below market and get a clear counter-offer strategy.',
}

const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'How do I know if a job offer is competitive?',
      acceptedAnswer: { '@type': 'Answer', text: 'A competitive offer pays at or above the 50th percentile for your role, level, and city — and includes equity and benefits that add up to a strong total compensation package. Hayven\'s Offer Evaluator scores any offer 0–100 across all components so you know exactly where it stands before you respond.' },
    },
    {
      '@type': 'Question',
      name: 'Should I negotiate every job offer?',
      acceptedAnswer: { '@type': 'Answer', text: 'Yes. Employers expect candidates to negotiate and build room into initial offers. A 2022 Fidelity survey found that 85% of Americans who countered a job offer got at least some of what they asked for, and offers are almost never rescinded because a candidate countered professionally. Not negotiating means accepting less than the company already planned to pay you.' },
    },
    {
      '@type': 'Question',
      name: 'What components of a job offer are negotiable?',
      acceptedAnswer: { '@type': 'Answer', text: 'Base salary, signing bonus, equity (stock options or RSUs), remote work flexibility, start date, PTO, and professional development budget are all commonly negotiable. When base salary is fixed by a salary band, signing bonuses and equity are often the easiest levers to move.' },
    },
    {
      '@type': 'Question',
      name: 'How long do I have to respond to a job offer?',
      acceptedAnswer: { '@type': 'Answer', text: 'Most offers give you 3–7 days to respond. If you need more time, ask for it — a simple "I\'m very excited and want to make sure I review the details carefully; can I have until [date]?" is almost always granted. Never accept or decline under artificial urgency.' },
    },
  ],
}

const benefits = [
  { icon: Scale, title: 'Total comp breakdown', desc: 'Go beyond base salary. See the full picture — equity, bonus, benefits, and perks — in one clear view.' },
  { icon: AlertCircle, title: 'Red flags surfaced', desc: 'Spot the warning signs most candidates miss: vague equity terms, below-market ranges, missing benefits.' },
  { icon: TrendingUp, title: 'Know your counter', desc: 'Walk away with a clear counter-offer strategy and the confidence to execute it.' },
]

const steps = [
  { number: '01', title: 'Paste in your offer', desc: 'Enter the details of your job offer — salary, equity, bonus, benefits, location, and role.' },
  { number: '02', title: 'Get your evaluation', desc: 'See how your offer stacks up against market benchmarks and what each component is actually worth.' },
  { number: '03', title: 'Decide with confidence', desc: 'Accept, counter, or decline — with a clear rationale backed by data instead of gut feel.' },
]

export default function OfferEvaluatorPage() {
  return (
    <div style={{ background: '#fff', minHeight: '100vh' }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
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
          Is this offer actually<br /><span style={{ color: '#4169E1' }}>worth taking?</span>
        </h1>
        <p style={{ fontSize: 18, color: '#475569', lineHeight: 1.7, maxWidth: 600, margin: '0 auto 40px' }}>
          A competitive job offer pays at or above the 50th percentile for your role and city — and the base salary is only part of it. Hayven scores your entire offer across salary, equity, bonus, and benefits on a 0–100 scale so you know exactly what&apos;s below market, what to push on, and what to say before you sign.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 48 }}>
          <Link href="/signup" style={{ height: 48, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0 28px', background: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)', color: '#fff', borderRadius: 10, fontSize: 15, fontWeight: 700, textDecoration: 'none', boxShadow: '0 3px 10px rgba(239,68,68,0.3)' }}>Get Started Free <ArrowRight size={15} /></Link>
        </div>
        <div style={{ display: 'flex', gap: 24, justifyContent: 'center', flexWrap: 'wrap' }}>
          {['Full comp breakdown', 'Market benchmarks', 'Included with Pro'].map(t => (
            <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#64748b' }}><CheckCircle size={14} color="#16a34a" />{t}</div>
          ))}
        </div>
      </section>

      <section style={{ background: '#f8fafc', borderTop: '0.5px solid #e5e7eb', borderBottom: '0.5px solid #e5e7eb', padding: '72px 24px' }}>
        <div style={{ maxWidth: 960, margin: '0 auto' }}>
          <h2 style={{ fontSize: 'clamp(22px, 3.5vw, 34px)', fontWeight: 800, letterSpacing: '-0.02em', color: '#0f172a', textAlign: 'center', marginBottom: 12 }}>Don&apos;t sign until you know what you&apos;re signing.</h2>
          <p style={{ fontSize: 16, color: '#64748b', textAlign: 'center', maxWidth: 520, margin: '0 auto 56px' }}>Most candidates evaluate offers on feeling. The ones who come out ahead use data.</p>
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
            { href: '/compensation-analyzer', label: 'Compensation Analyzer' },
            { href: '/counter-offer-builder', label: 'Counter-Offer Builder' },
            { href: '/equity-calculator', label: 'Equity Calculator' },
            { href: '/negotiation-playbook', label: 'Negotiation Playbook' },
          ].map(({ href, label }) => (
            <Link key={href} href={href} style={{ fontSize: 13, color: '#4169E1', textDecoration: 'none', border: '1px solid #dbeafe', borderRadius: 8, padding: '6px 14px', background: '#eff6ff' }}>{label}</Link>
          ))}
        </div>
      </section>

      <section style={{ background: '#0f172a', padding: '72px 24px', textAlign: 'center' }}>
        <h2 style={{ fontSize: 'clamp(24px, 4vw, 38px)', fontWeight: 800, color: '#fff', letterSpacing: '-0.02em', marginBottom: 16 }}>Know what your offer is really worth.</h2>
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
