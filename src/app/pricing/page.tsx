import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight, Check, Minus } from 'lucide-react'
import { FEATURES, FREE_JOB_APPLICATION_LIMIT, getAllowance, type FeatureId } from '@/lib/entitlements/policy'

const TITLE = 'Hayven Pricing — Free Plan and Pro ($20/month)'
const DESCRIPTION = 'Start free with a resume analysis, salary calculators and a job tracker. Upgrade to Hayven Pro for $20/month for unlimited coaching, full resume rewrites and every negotiation tool.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: 'https://www.gethayven.com/pricing' },
  openGraph: { title: TITLE, description: DESCRIPTION, url: 'https://www.gethayven.com/pricing', images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Hayven' }] },
}

const schema = {
  '@context': 'https://schema.org',
  '@type': 'Product',
  name: 'Hayven Pro',
  description: 'Unlimited AI career coaching, complete resume rewrites with PDF download, and the full set of salary negotiation tools.',
  brand: { '@type': 'Brand', name: 'Hayven' },
  url: 'https://www.gethayven.com/pricing',
  offers: [
    { '@type': 'Offer', name: 'Hayven Free', price: '0', priceCurrency: 'USD', url: 'https://www.gethayven.com/signup', availability: 'https://schema.org/InStock' },
    {
      '@type': 'Offer', name: 'Hayven Pro', url: 'https://www.gethayven.com/pricing', availability: 'https://schema.org/InStock',
      priceSpecification: { '@type': 'UnitPriceSpecification', price: '20', priceCurrency: 'USD', billingDuration: 1, billingIncrement: 1, unitCode: 'MON' },
    },
  ],
}

// Free allowances come straight from the entitlement policy, so this page cannot drift from what the product enforces.
function freeAllowance(feature: FeatureId, noun: string): string {
  const a = getAllowance(feature, false)
  if (!a) return 'Included'
  return a.period === 'lifetime' ? `${a.limit} ${noun}` : `${a.limit} ${noun} per month`
}

type Row = { label: string; free: string | null; pro: string }
const ROWS: Row[] = [
  { label: 'Resume analysis (ATS score, strengths, missing keywords)', free: freeAllowance('resume_analysis', 'analysis'), pro: 'Unlimited' },
  { label: 'Full resume rewrite and job-specific tailoring', free: null, pro: 'Included' },
  { label: 'Resume PDF download', free: null, pro: 'Included' },
  { label: 'Cover letter', free: `Opening paragraph only (${getAllowance('cover_letter', false)?.limit ?? 1} free)`, pro: 'Full letters, unlimited' },
  { label: 'Sarah, your AI career coach', free: freeAllowance('sarah_chat', 'messages'), pro: 'Unlimited' },
  { label: 'Interview and negotiation practice', free: freeAllowance('interview_practice', 'sessions') + ' (1 question with feedback)', pro: 'Unlimited' },
  { label: 'Compensation analyzer', free: freeAllowance('calculator_comp', 'runs'), pro: 'Unlimited' },
  { label: 'Equity calculator', free: freeAllowance('calculator_equity', 'runs'), pro: 'Unlimited' },
  { label: 'Salary, hourly and paycheck calculators', free: 'Included', pro: 'Included' },
  { label: 'Job application tracker', free: `Up to ${FREE_JOB_APPLICATION_LIMIT} applications`, pro: 'Unlimited' },
  { label: 'Counter-offer builder, objection handler, negotiation playbook, offer evaluator', free: null, pro: 'Included' },
  { label: 'Career plan and promotion tools', free: null, pro: 'Included' },
  { label: 'Job search', free: null, pro: 'Included' },
]

const FAQ = [
  { q: 'Is Hayven really free to start?', a: 'Yes. You can create an account without a credit card and use the free allowances above. Nothing is charged unless you choose Pro.' },
  { q: 'What happens when I reach a free limit?', a: 'You keep everything you already created. The tool tells you which limit you reached and what Pro adds. Nothing is deleted, and you are never charged automatically.' },
  { q: 'How much is Pro, and how does billing work?', a: 'Pro is $20 per month, billed monthly through Stripe. Your card details never touch Hayven’s servers.' },
  { q: 'Can I cancel?', a: 'Yes, at any time from the billing page in your account. Your Pro access runs until the end of the period you already paid for.' },
  { q: 'Is the salary guidance a guarantee?', a: 'No. Hayven provides AI-generated guidance and estimates for informational purposes. Market figures are estimates, and results depend on your situation.' },
]

const cell: React.CSSProperties = { padding: '14px 16px', fontSize: 14, color: '#475569', borderTop: '1px solid #e5e7eb', verticalAlign: 'top' }

export default function PricingPage() {
  return (
    <div style={{ background: '#fff', minHeight: '100vh', fontFamily: '-apple-system, BlinkMacSystemFont, Inter, sans-serif' }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />

      <header className="marketing-header" style={{ borderBottom: '0.5px solid #e5e7eb', padding: '0 32px', height: 60, display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: '#fff', zIndex: 50 }}>
        <Link href="/" style={{ display: 'flex', alignItems: 'center' }}>
          <Image src="/logo.svg" alt="Hayven" width={190} height={52} style={{ objectFit: 'contain' }} priority />
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Link href="/login" style={{ fontSize: 14, color: '#6b7280', textDecoration: 'none', padding: '7px 14px' }}>Sign in</Link>
          <Link href="/signup" style={{ fontSize: 14, fontWeight: 700, background: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)', color: '#fff', textDecoration: 'none', padding: '8px 16px', borderRadius: 8, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            Get Started Free <ArrowRight size={14} />
          </Link>
        </div>
      </header>

      <main style={{ maxWidth: 960, margin: '0 auto', padding: '64px 24px 96px' }}>
        <section style={{ textAlign: 'center', marginBottom: 48 }}>
          <p style={{ fontSize: 13, fontWeight: 700, color: '#4169E1', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 16 }}>Pricing</p>
          <h1 style={{ fontSize: 'clamp(30px, 5vw, 48px)', fontWeight: 800, lineHeight: 1.15, letterSpacing: '-0.03em', color: '#0f172a', margin: '0 0 16px' }}>
            Start free. Upgrade when you need more.
          </h1>
          <p style={{ fontSize: 17, lineHeight: 1.7, color: '#475569', maxWidth: 600, margin: '0 auto' }}>
            Try the tools with no credit card. Pro is $20 a month and you can cancel anytime.
          </p>
        </section>

        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20, marginBottom: 64 }}>
          <div style={{ border: '1px solid #e5e7eb', borderRadius: 14, padding: 28, display: 'flex', flexDirection: 'column' }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: '#0f172a', margin: '0 0 4px' }}>Free</h2>
            <div style={{ fontSize: 34, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>$0</div>
            <p style={{ fontSize: 14, color: '#64748b', margin: '0 0 20px' }}>No credit card required.</p>
            <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 24px', display: 'grid', gap: 10, fontSize: 14, color: '#475569', lineHeight: 1.5 }}>
              {['One full resume analysis', 'Sarah career coach: a few messages to try it', 'Salary, hourly and paycheck calculators', `Job tracker for up to ${FREE_JOB_APPLICATION_LIMIT} applications`, 'Compensation and equity calculators with monthly runs'].map(t => (
                <li key={t} style={{ display: 'flex', gap: 10 }}><Check size={16} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />{t}</li>
              ))}
            </ul>
            <Link href="/signup" style={{ marginTop: 'auto', textAlign: 'center', fontSize: 15, fontWeight: 700, color: '#0f172a', textDecoration: 'none', border: '1px solid #cbd5e1', borderRadius: 10, padding: '12px 16px' }}>
              Start free
            </Link>
          </div>

          <div style={{ border: '2px solid #4169E1', borderRadius: 14, padding: 28, background: '#f8f9ff', display: 'flex', flexDirection: 'column' }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: '#4169E1', margin: '0 0 4px' }}>Pro</h2>
            <div style={{ fontSize: 34, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>$20<span style={{ fontSize: 15, fontWeight: 400, color: '#64748b' }}>/month</span></div>
            <p style={{ fontSize: 14, color: '#64748b', margin: '0 0 20px' }}>Billed monthly. Cancel anytime.</p>
            <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 24px', display: 'grid', gap: 10, fontSize: 14, color: '#475569', lineHeight: 1.5 }}>
              {['Everything in Free, without the limits', 'Unlimited coaching with Sarah', 'Complete resume rewrite, tailoring and PDF download', 'Full cover letters', 'Counter-offer, objection and playbook tools', 'Career plan, promotion tools and job search'].map(t => (
                <li key={t} style={{ display: 'flex', gap: 10 }}><Check size={16} color="#4169E1" style={{ flexShrink: 0, marginTop: 2 }} />{t}</li>
              ))}
            </ul>
            <Link href="/signup?redirect=/account/billing" style={{ marginTop: 'auto', textAlign: 'center', fontSize: 15, fontWeight: 700, color: '#fff', textDecoration: 'none', background: '#4169E1', borderRadius: 10, padding: '12px 16px' }}>
              Get Pro
            </Link>
          </div>
        </section>

        <section style={{ marginBottom: 64 }}>
          <h2 style={{ fontSize: 26, fontWeight: 700, letterSpacing: '-0.02em', color: '#0f172a', marginBottom: 20 }}>What is included</h2>
          <p className="table-scroll-hint">Swipe sideways to see Free and Pro columns</p>
          <div className="table-scroll" style={{ overflowX: 'auto', border: '1px solid #e5e7eb', borderRadius: 12 }}>
            <table style={{ width: '100%', minWidth: 560, borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: '#f8fafc' }}>
                  <th style={{ ...cell, borderTop: 'none', fontWeight: 700, color: '#0f172a' }} scope="col">Feature</th>
                  <th style={{ ...cell, borderTop: 'none', fontWeight: 700, color: '#0f172a' }} scope="col">Free</th>
                  <th style={{ ...cell, borderTop: 'none', fontWeight: 700, color: '#4169E1' }} scope="col">Pro</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map(r => (
                  <tr key={r.label}>
                    <th scope="row" style={{ ...cell, fontWeight: 600, color: '#0f172a' }}>{r.label}</th>
                    <td style={cell}>{r.free ?? <span aria-label="Not included" style={{ display: 'inline-flex', color: '#94a3b8' }}><Minus size={16} /></span>}</td>
                    <td style={{ ...cell, color: '#0f172a' }}>{r.pro}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 13, color: '#94a3b8', lineHeight: 1.6, marginTop: 12 }}>
            Accounts created before these limits were introduced keep the allowances they signed up with. Hayven provides AI-generated guidance for informational purposes. Estimates are not guarantees.
          </p>
        </section>

        <section style={{ marginBottom: 64 }}>
          <h2 style={{ fontSize: 26, fontWeight: 700, letterSpacing: '-0.02em', color: '#0f172a', marginBottom: 24 }}>Pricing questions</h2>
          {FAQ.map(f => (
            <div key={f.q} style={{ marginBottom: 24 }}>
              <h3 style={{ fontSize: 17, fontWeight: 700, color: '#0f172a', margin: '0 0 6px' }}>{f.q}</h3>
              <p style={{ fontSize: 15, lineHeight: 1.7, color: '#475569', margin: 0 }}>{f.a}</p>
            </div>
          ))}
        </section>

        <section style={{ textAlign: 'center', background: '#0f172a', borderRadius: 16, padding: '40px 24px' }}>
          <h2 style={{ fontSize: 26, fontWeight: 800, color: '#fff', margin: '0 0 10px' }}>Try it before you decide</h2>
          <p style={{ fontSize: 15, color: 'rgba(255,255,255,0.7)', margin: '0 0 22px' }}>Create a free account and run your first resume analysis in a few minutes.</p>
          <Link href="/signup" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 700, background: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)', color: '#fff', textDecoration: 'none', padding: '12px 22px', borderRadius: 10 }}>
            Get Started Free <ArrowRight size={16} />
          </Link>
        </section>
      </main>

      <footer style={{ borderTop: '1px solid #e5e7eb', padding: '24px', textAlign: 'center', fontSize: 13, color: '#94a3b8' }}>
        <Link href="/" style={{ color: '#64748b', textDecoration: 'none', marginRight: 16 }}>Home</Link>
        <Link href="/about" style={{ color: '#64748b', textDecoration: 'none', marginRight: 16 }}>About</Link>
        <Link href="/privacy" style={{ color: '#64748b', textDecoration: 'none', marginRight: 16 }}>Privacy</Link>
        <Link href="/terms" style={{ color: '#64748b', textDecoration: 'none' }}>Terms</Link>
      </footer>
    </div>
  )
}
