import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Salary Negotiation Blog — Tips, Scripts & Guides | Hayven',
  description: 'Practical guides on salary negotiation, counter-offers, job offer evaluation, and career compensation. Scripts, templates, and strategies that actually work.',
  alternates: { canonical: 'https://www.gethayven.com/blog' },
  openGraph: {
    title: 'Salary Negotiation Blog — Tips, Scripts & Guides | Hayven',
    description: 'Practical guides on salary negotiation, counter-offers, job offer evaluation, and career compensation.',
    url: 'https://www.gethayven.com/blog',
    siteName: 'Hayven',
    type: 'website',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Hayven' }],
  },
}

const posts = [
  {
    slug: 'how-to-negotiate-salary-after-job-offer',
    title: 'How to Negotiate Salary After a Job Offer: Scripts & Steps',
    description: 'Step-by-step guide to negotiating your salary after receiving a job offer, with real scripts for email and phone.',
    category: 'Negotiation',
  },
  {
    slug: 'how-to-negotiate-a-salary',
    title: 'How to Negotiate a Salary: The Complete Guide',
    description: 'Everything you need to know to negotiate your salary confidently, from research to the final handshake.',
    category: 'Negotiation',
  },
  {
    slug: 'how-to-negotiate-salary-offer',
    title: 'How to Negotiate a Salary Offer: Scripts & Strategy',
    description: 'Proven scripts and strategies for negotiating a salary offer without awkwardness or risk.',
    category: 'Negotiation',
  },
  {
    slug: 'how-to-negotiate-salary-in-an-interview',
    title: 'How to Negotiate Salary in an Interview',
    description: 'What to say when salary comes up during the interview — before you have an offer in hand.',
    category: 'Negotiation',
  },
  {
    slug: 'how-to-ask-for-a-raise-scripts-that-work',
    title: 'How to Ask for a Raise: Scripts That Actually Work',
    description: 'Word-for-word scripts and timing strategies for asking your manager for a raise.',
    category: 'Raises',
  },
  {
    slug: 'salary-negotiation-email-template',
    title: 'Salary Negotiation Email Template (Copy & Paste)',
    description: 'A plug-and-play salary negotiation email template you can copy, customize, and send today.',
    category: 'Templates',
  },
  {
    slug: 'what-to-say-when-recruiter-asks-current-salary',
    title: 'What to Say When a Recruiter Asks Your Current Salary',
    description: 'How to handle the current salary question without underselling yourself or lying.',
    category: 'Negotiation',
  },
  {
    slug: 'how-to-evaluate-a-job-offer',
    title: 'How to Evaluate a Job Offer (Beyond the Base Salary)',
    description: 'A framework for evaluating total compensation: base, equity, benefits, and growth.',
    category: 'Offers',
  },
  {
    slug: 'what-your-equity-is-actually-worth',
    title: 'What Your Startup Equity Is Actually Worth (Honestly)',
    description: 'An honest breakdown of how to value startup equity, options, and RSUs before signing an offer.',
    category: 'Equity',
  },
  {
    slug: 'how-to-negotiate-signing-bonus',
    title: 'How to Negotiate a Signing Bonus',
    description: 'When and how to ask for a signing bonus — even when the base salary feels non-negotiable.',
    category: 'Offers',
  },
  {
    slug: 'how-to-negotiate-remote-job-offer',
    title: 'How to Negotiate a Remote Job Offer',
    description: 'Remote job negotiation strategy: location adjustments, home office stipends, and flexibility.',
    category: 'Offers',
  },
  {
    slug: 'how-to-negotiate-saas-job-offer',
    title: 'How to Negotiate a SaaS Job Offer: Scripts & Strategy',
    description: 'SaaS-specific negotiation tactics for base, variable comp, equity, and accelerators.',
    category: 'Offers',
  },
  {
    slug: 'recruiter-types-and-how-to-handle',
    title: 'The 5 Recruiter Types (And How to Negotiate With Each)',
    description: 'Know who you\'re dealing with — internal, agency, retained — and adapt your strategy accordingly.',
    category: 'Strategy',
  },
  {
    slug: 'why-professionals-leave-money-on-table',
    title: 'Why Most People Never Negotiate Their Salary (And How to Fix It)',
    description: 'The psychology behind why we don\'t negotiate and practical steps to overcome it.',
    category: 'Strategy',
  },
  {
    slug: 'what-does-a-career-coach-do',
    title: 'What Does a Career Coach Do? (And Do You Actually Need One?)',
    description: 'An honest look at what career coaches offer and when AI tools can fill the same role.',
    category: 'Career',
  },
  {
    slug: 'average-software-engineer-salary-by-city',
    title: 'Average Software Engineer Salary by City (2026)',
    description: 'Real software engineer salaries across major US cities, with cost-of-living adjustments.',
    category: 'Salaries',
  },
  {
    slug: 'software-engineer-resume',
    title: 'Software Engineer Resume: Examples & Tips That Get Interviews',
    description: 'Resume templates and writing tips for software engineers at every level.',
    category: 'Resumes',
  },
  {
    slug: 'product-manager-resume',
    title: 'Product Manager Resume: Examples & Tips That Get Interviews',
    description: 'How to write a product manager resume that highlights impact and gets callbacks.',
    category: 'Resumes',
  },
  {
    slug: 'data-scientist-resume',
    title: 'Data Scientist Resume: Examples & Tips That Get Interviews',
    description: 'Data scientist resume examples with tips on showcasing technical skills and projects.',
    category: 'Resumes',
  },
  {
    slug: 'financial-analyst-resume',
    title: 'Financial Analyst Resume: Examples & Tips That Get Interviews',
    description: 'Financial analyst resume templates and writing advice for entry-level to senior roles.',
    category: 'Resumes',
  },
  {
    slug: 'marketing-manager-resume',
    title: 'Marketing Manager Resume: Examples, Templates & Tips (2026)',
    description: 'Marketing manager resume examples that show results, not just responsibilities.',
    category: 'Resumes',
  },
  {
    slug: 'project-manager-resume',
    title: 'Project Manager Resume: Examples & Tips That Get Interviews',
    description: 'Project manager resume templates with guidance on certifications and metrics.',
    category: 'Resumes',
  },
  {
    slug: 'operations-manager-resume',
    title: 'Operations Manager Resume: Examples & Tips That Get Interviews',
    description: 'Operations manager resume advice with examples of strong bullets and formats.',
    category: 'Resumes',
  },
  {
    slug: 'ux-designer-resume',
    title: 'UX Designer Resume: Examples & Tips That Get Interviews',
    description: 'UX designer resume tips for showcasing your process, tools, and portfolio.',
    category: 'Resumes',
  },
  {
    slug: 'account-executive-resume',
    title: 'Account Executive Resume: Examples & Tips That Get Interviews',
    description: 'Account executive resume examples that lead with quota attainment and revenue impact.',
    category: 'Resumes',
  },
]

const categoryColors: Record<string, string> = {
  Negotiation: '#4169E1',
  Raises: '#7c3aed',
  Templates: '#0891b2',
  Offers: '#059669',
  Equity: '#d97706',
  Strategy: '#dc2626',
  Career: '#6b7280',
  Salaries: '#0284c7',
  Resumes: '#374151',
}

export default function BlogIndex() {
  return (
    <div style={{ background: '#fff', minHeight: '100vh', fontFamily: '-apple-system, BlinkMacSystemFont, Inter, sans-serif' }}>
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

      <main style={{ maxWidth: 900, margin: '0 auto', padding: '64px 24px 120px' }}>
        <div style={{ marginBottom: 56 }}>
          <p style={{ fontSize: 13, fontWeight: 700, color: '#4169E1', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 16 }}>Hayven Blog</p>
          <h1 style={{ fontSize: 'clamp(28px, 4vw, 44px)', fontWeight: 800, lineHeight: 1.15, letterSpacing: '-0.03em', color: '#0f172a', marginBottom: 16 }}>
            Salary Negotiation Guides
          </h1>
          <p style={{ fontSize: 17, color: '#475569', lineHeight: 1.7, maxWidth: 560 }}>
            Practical guides, scripts, and strategies for negotiating your salary, evaluating job offers, and building a career you're paid well for.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 24 }}>
          {posts.map(post => (
            <Link
              key={post.slug}
              href={`/blog/${post.slug}`}
              style={{ textDecoration: 'none', border: '1px solid #e5e7eb', borderRadius: 12, padding: '24px', display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <span style={{
                display: 'inline-block',
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.07em',
                textTransform: 'uppercase',
                color: categoryColors[post.category] ?? '#6b7280',
                marginBottom: 2,
              }}>
                {post.category}
              </span>
              <span style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', lineHeight: 1.4 }}>{post.title}</span>
              <span style={{ fontSize: 13, color: '#64748b', lineHeight: 1.6, flexGrow: 1 }}>{post.description}</span>
              <span style={{ fontSize: 13, color: '#4169E1', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4, marginTop: 4 }}>
                Read article <ArrowRight size={12} />
              </span>
            </Link>
          ))}
        </div>

        <div style={{ marginTop: 72, background: 'linear-gradient(135deg, #f8f9ff 0%, #fff5f5 100%)', border: '1px solid #e5e7eb', borderRadius: 16, padding: '40px 36px', textAlign: 'center' }}>
          <h2 style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em', marginBottom: 12 }}>
            Put these guides to work
          </h2>
          <p style={{ fontSize: 15, color: '#64748b', lineHeight: 1.7, marginBottom: 28, maxWidth: 400, margin: '0 auto 28px' }}>
            Hayven&apos;s AI tools help you apply this advice to your actual situation — your role, your offer, your numbers.
          </p>
          <Link href="/signup" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)', color: '#fff', fontWeight: 700, fontSize: 15, padding: '13px 28px', borderRadius: 10, textDecoration: 'none', boxShadow: '0 4px 14px rgba(239,68,68,0.3)' }}>
            Try Hayven Free <ArrowRight size={15} />
          </Link>
        </div>
      </main>

      <footer style={{ borderTop: '0.5px solid #e5e7eb', padding: '32px 24px', textAlign: 'center' }}>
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
