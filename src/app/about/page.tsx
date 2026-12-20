import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight } from 'lucide-react'

export const metadata: Metadata = {
  title: 'About Hayven — AI-Powered Salary Negotiation',
  description: 'Hayven is an AI compensation platform that helps professionals know their market rate, build counter-offers, and negotiate with confidence. Learn about our mission.',
  alternates: { canonical: 'https://www.gethayven.com/about' },
  openGraph: {
    title: 'About Hayven — AI-Powered Salary Negotiation',
    description: 'Hayven helps professionals stop leaving money on the table. AI-powered tools for market rates, counter-offers, and negotiation practice.',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Hayven' }],
  },
}

const schema = {
  '@context': 'https://schema.org',
  '@type': 'AboutPage',
  name: 'About Hayven',
  url: 'https://www.gethayven.com/about',
  description: 'Hayven is an AI compensation platform that helps professionals know their market rate, build counter-offers, and negotiate with confidence.',
  mainEntity: {
    '@type': 'Organization',
    name: 'Hayven',
    url: 'https://www.gethayven.com',
    foundingDate: '2024',
    description: 'AI-powered salary negotiation and compensation tools for professionals.',
    sameAs: [
      'https://twitter.com/gethayven',
      'https://www.linkedin.com/company/gethayven',
    ],
  },
}

const tools = [
  { name: 'Compensation Analyzer', href: '/compensation-analyzer', desc: 'Know your market rate before any negotiation.' },
  { name: 'Counter-Offer Builder', href: '/counter-offer-builder', desc: 'Get the exact script and number to send.' },
  { name: 'Offer Evaluator', href: '/offer-evaluator', desc: 'Understand what an offer is really worth.' },
  { name: 'Negotiation Simulator', href: '/negotiation-simulator', desc: 'Practice against an AI recruiter before the real call.' },
  { name: 'AI Career Coach', href: '/ai-career-coach', desc: 'Talk through your situation with Sarah, your AI coach.' },
  { name: 'Equity Calculator', href: '/equity-calculator', desc: 'Find out what your stock options and RSUs are worth.' },
]

export default function AboutPage() {
  return (
    <div style={{ background: '#fff', minHeight: '100vh', fontFamily: '-apple-system, BlinkMacSystemFont, Inter, sans-serif' }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />

      {/* Header */}
      <header style={{ borderBottom: '0.5px solid #e5e7eb', padding: '0 32px', height: 60, display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: '#fff', zIndex: 50 }}>
        <Link href="/" style={{ display: 'flex', alignItems: 'center' }}>
          <Image src="/logo.svg" alt="Hayven" width={190} height={52} style={{ objectFit: 'contain' }} priority />
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Link href="/login" style={{ fontSize: 14, color: '#6b7280', textDecoration: 'none', padding: '7px 14px' }}>Sign in</Link>
          <Link href="/signup" style={{ fontSize: 14, fontWeight: 700, background: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)', color: '#fff', textDecoration: 'none', padding: '8px 18px', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 6, boxShadow: '0 3px 10px rgba(239,68,68,0.3)' }}>
            Get Started Free <ArrowRight size={14} />
          </Link>
        </div>
      </header>

      <main style={{ maxWidth: 760, margin: '0 auto', padding: '64px 24px 120px' }}>

        {/* Mission */}
        <section style={{ marginBottom: 72 }}>
          <p style={{ fontSize: 13, fontWeight: 700, color: '#4169E1', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 16 }}>About Hayven</p>
          <h1 style={{ fontSize: 'clamp(32px, 5vw, 52px)', fontWeight: 800, lineHeight: 1.15, letterSpacing: '-0.03em', color: '#0f172a', marginBottom: 24 }}>
            We built the platform we wished existed when we got our first offers.
          </h1>
          <p style={{ fontSize: 17, lineHeight: 1.8, color: '#475569', marginBottom: 20 }}>
            Most professionals accept the first number they're given. Not because they're happy with it — but because they don't know what to say, don't know what they're worth, and don't want to risk the offer by pushing back wrong.
          </p>
          <p style={{ fontSize: 17, lineHeight: 1.8, color: '#475569', marginBottom: 20 }}>
            The result is a compensation gap that compounds over an entire career. The average professional leaves <strong style={{ color: '#0f172a' }}>$1–2 million on the table</strong> over their working life simply by never negotiating effectively.
          </p>
          <p style={{ fontSize: 17, lineHeight: 1.8, color: '#475569' }}>
            Hayven exists to close that gap. We give every professional access to the same tools, data, and preparation that top earners use — without needing a career coach, an MBA, or a friend at the company.
          </p>
        </section>

        {/* What Hayven is */}
        <section style={{ marginBottom: 72 }}>
          <h2 style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em', color: '#0f172a', marginBottom: 20 }}>What Hayven is</h2>
          <p style={{ fontSize: 17, lineHeight: 1.8, color: '#475569', marginBottom: 20 }}>
            Hayven is an AI-powered compensation platform for professionals navigating salary negotiations, job offers, and raises. It combines real market data, AI analysis, and guided workflows to help you:
          </p>
          <ul style={{ fontSize: 16, lineHeight: 1.9, color: '#475569', paddingLeft: 24, marginBottom: 20 }}>
            <li><strong style={{ color: '#0f172a' }}>Know your market rate</strong> — see what people in your role, city, and experience level actually earn</li>
            <li><strong style={{ color: '#0f172a' }}>Build your counter-offer</strong> — get a data-backed number, the email to send, and the script for the call</li>
            <li><strong style={{ color: '#0f172a' }}>Practice the conversation</strong> — run realistic simulations with an AI recruiter before the real thing</li>
            <li><strong style={{ color: '#0f172a' }}>Evaluate any offer</strong> — understand total compensation, equity, and how an offer stacks up to the market</li>
            <li><strong style={{ color: '#0f172a' }}>Handle objections</strong> — get responses to "the budget is fixed" and every other recruiter pushback</li>
          </ul>
          <p style={{ fontSize: 17, lineHeight: 1.8, color: '#475569' }}>
            Hayven is free to start. The Pro plan ($20/month) unlocks unlimited access to all tools, the AI career coach, and advanced analysis.
          </p>
        </section>

        {/* Tools */}
        <section style={{ marginBottom: 72 }}>
          <h2 style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em', color: '#0f172a', marginBottom: 24 }}>The tools</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
            {tools.map(tool => (
              <Link key={tool.href} href={tool.href} style={{ textDecoration: 'none', border: '1px solid #e5e7eb', borderRadius: 12, padding: '20px 20px', display: 'block', transition: 'border-color 0.15s' }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>{tool.name}</div>
                <div style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6 }}>{tool.desc}</div>
              </Link>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section style={{ marginBottom: 72 }}>
          <h2 style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em', color: '#0f172a', marginBottom: 20 }}>Pricing</h2>
          <p style={{ fontSize: 17, lineHeight: 1.8, color: '#475569', marginBottom: 16 }}>
            Hayven has a free tier and a Pro plan.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
            <div style={{ border: '1px solid #e5e7eb', borderRadius: 12, padding: '24px 24px' }}>
              <div style={{ fontSize: 20, fontWeight: 800, color: '#0f172a', marginBottom: 4 }}>Free</div>
              <div style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', marginBottom: 12 }}>$0</div>
              <ul style={{ fontSize: 14, color: '#475569', lineHeight: 1.9, paddingLeft: 20, margin: 0 }}>
                <li>One resume analysis (a preview of the premium parts)</li>
                <li>Salary, hourly, paycheck and cost calculators</li>
                <li>Job tracker (up to 3 applications)</li>
                <li>5 messages with Sarah, your AI coach</li>
              </ul>
            </div>
            <div style={{ border: '2px solid #4169E1', borderRadius: 12, padding: '24px 24px', background: '#f8f9ff' }}>
              <div style={{ fontSize: 20, fontWeight: 800, color: '#4169E1', marginBottom: 4 }}>Pro</div>
              <div style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', marginBottom: 12 }}>$20<span style={{ fontSize: 14, fontWeight: 400, color: '#64748b' }}>/month</span></div>
              <ul style={{ fontSize: 14, color: '#475569', lineHeight: 1.9, paddingLeft: 20, margin: 0 }}>
                <li>Everything in Free, without the limits</li>
                <li>Unlimited coaching with Sarah</li>
                <li>Full resume rewrite and PDF download</li>
                <li>Counter-offer, objection and playbook tools</li>
                <li>Career plan and job search</li>
              </ul>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section style={{ marginBottom: 72 }}>
          <h2 style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em', color: '#0f172a', marginBottom: 32 }}>Frequently asked questions</h2>
          {[
            {
              q: 'What is Hayven?',
              a: 'Hayven is an AI-powered compensation platform that helps professionals negotiate salaries, evaluate job offers, and understand their market value. It includes tools for counter-offer building, negotiation practice, equity calculation, and AI career coaching.',
            },
            {
              q: 'Is Hayven free to use?',
              a: 'Yes. Hayven has a free tier with one resume analysis preview, salary calculators, a job tracker for up to 3 applications, and 5 messages with the AI coach. The Pro plan ($20/month) unlocks unlimited coaching, full resume rewrites and every negotiation tool. See the pricing page for the full comparison.',
            },
            {
              q: 'How accurate is the salary data?',
              a: 'Hayven\'s market rate data is aggregated from multiple sources and updated regularly. It reflects real compensation data for thousands of roles across the US, broken down by experience level, company size, and location.',
            },
            {
              q: 'Who is Hayven for?',
              a: 'Hayven is for anyone negotiating compensation — whether you have a new job offer, want to ask for a raise, or just want to know what you should be earning. It\'s especially useful for tech, finance, and professional services roles.',
            },
            {
              q: 'How is Hayven different from ChatGPT or generic AI assistants?',
              a: 'Hayven is purpose-built for compensation negotiation. It has real salary data, structured workflows for specific scenarios (new offer, raise, counter-offer), and an AI coach trained on negotiation strategy — not a general-purpose assistant.',
            },
          ].map(({ q, a }) => (
            <div key={q} style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: 24, marginBottom: 24 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', marginBottom: 10 }}>{q}</h3>
              <p style={{ fontSize: 15, color: '#475569', lineHeight: 1.75, margin: 0 }}>{a}</p>
            </div>
          ))}
        </section>

        {/* CTA */}
        <section style={{ background: 'linear-gradient(135deg, #f8f9ff 0%, #fff5f5 100%)', border: '1px solid #e5e7eb', borderRadius: 16, padding: '40px 36px', textAlign: 'center' }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em', marginBottom: 12 }}>Start negotiating smarter</h2>
          <p style={{ fontSize: 16, color: '#64748b', lineHeight: 1.7, marginBottom: 28, maxWidth: 420, margin: '0 auto 28px' }}>
            Free to start. Know your worth in 2 minutes.
          </p>
          <Link href="/signup" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)', color: '#fff', fontWeight: 700, fontSize: 15, padding: '13px 28px', borderRadius: 10, textDecoration: 'none', boxShadow: '0 4px 14px rgba(239,68,68,0.3)' }}>
            Get Started Free <ArrowRight size={15} />
          </Link>
        </section>

      </main>

      <footer style={{ borderTop: '0.5px solid #e5e7eb', padding: '32px 24px', textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 24, flexWrap: 'wrap' }}>
          <Link href="/" style={{ fontSize: 13, color: '#94a3b8', textDecoration: 'none' }}>Home</Link>
          <Link href="/pricing" style={{ fontSize: 13, color: '#94a3b8', textDecoration: 'none' }}>Pricing</Link>
          <Link href="/privacy" style={{ fontSize: 13, color: '#94a3b8', textDecoration: 'none' }}>Privacy</Link>
          <Link href="/blog" style={{ fontSize: 13, color: '#94a3b8', textDecoration: 'none' }}>Blog</Link>
        </div>
      </footer>
    </div>
  )
}
