import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight } from 'lucide-react'
import { LandingNav } from '@/components/negotiate/LandingNav'
import { SALARY_ROLES } from '@/lib/salaries/roles'

export const metadata: Metadata = {
  title: 'Salary Guides by Role — What You Should Be Earning | Hayven',
  description: 'Explore estimated salary ranges by role: 25th–90th percentile pay, top-paying cities, and negotiation tips tailored to your job title.',
  alternates: { canonical: 'https://www.gethayven.com/tools/salaries' },
  openGraph: {
    title: 'Salary Guides by Role | Hayven',
    description: 'Explore salary data and negotiation tips for dozens of roles.',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Hayven' }],
  },
}

function matchesQuery(role: { slug: string; title: string; category: string }, query: string) {
  const haystack = `${role.title} ${role.slug.replace(/-/g, ' ')} ${role.category}`.toLowerCase()
  return query.split(/\s+/).filter(Boolean).every(part => haystack.includes(part))
}

export default async function SalariesIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>
}) {
  const raw = (await searchParams).q
  const query = (Array.isArray(raw) ? raw[0] : raw ?? '').trim()
  const normalized = query.toLowerCase()
  const roles = normalized ? SALARY_ROLES.filter(role => matchesQuery(role, normalized)) : SALARY_ROLES

  return (
    <div style={{ background: '#fff', minHeight: '100vh' }}>
      <header style={{ borderBottom: '0.5px solid #e5e7eb', padding: '0 32px', height: 60, display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: '#fff', zIndex: 50 }}>
        <Link href="/" style={{ display: 'flex', alignItems: 'center' }}><Image src="/logo.svg" alt="Hayven" width={190} height={52} style={{ objectFit: 'contain' }} priority /></Link>
        <LandingNav />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Link href="/login" prefetch={true} style={{ fontSize: 14, color: '#6b7280', textDecoration: 'none', padding: '7px 14px' }}>Sign in</Link>
          <Link href="/signup" style={{ fontSize: 14, fontWeight: 700, background: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)', color: '#fff', textDecoration: 'none', padding: '8px 18px', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 6, boxShadow: '0 3px 10px rgba(239,68,68,0.3)' }}>Get Started Free <ArrowRight size={14} /></Link>
        </div>
      </header>

      <section style={{ maxWidth: 800, margin: '0 auto', padding: '56px 24px 40px' }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', letterSpacing: '0.08em', marginBottom: 16 }}>SALARY GUIDES</div>
        <h1 style={{ fontSize: 'clamp(28px, 5vw, 52px)', fontWeight: 800, lineHeight: 1.12, letterSpacing: '-0.03em', marginBottom: 16, color: '#0f172a' }}>
          Know what you should be earning.
        </h1>
        <p style={{ fontSize: 17, color: '#475569', lineHeight: 1.7, maxWidth: 520, marginBottom: 24 }}>
          Estimated salary ranges, top-paying cities, and negotiation tips for the roles people actually work.
        </p>

        <form action="/tools/salaries" method="get" style={{ display: 'flex', gap: 8, marginBottom: 32, flexWrap: 'wrap' }}>
          <label htmlFor="salary-role-search" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Search salary guides</label>
          <input
            id="salary-role-search"
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search roles, e.g. engineer"
            style={{ flex: 1, minWidth: 200, height: 44, padding: '0 14px', border: '1px solid #e5e7eb', borderRadius: 10, fontSize: 14 }}
          />
          <button type="submit" style={{ height: 44, padding: '0 16px', background: '#0f172a', color: '#fff', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600 }}>
            Search
          </button>
        </form>

        {query && (
          <p style={{ fontSize: 14, color: '#64748b', marginBottom: 20 }}>
            {roles.length === 0
              ? <>No salary guides match “{query}”. <Link href="/tools/salaries" style={{ color: '#4169E1', fontWeight: 600, textDecoration: 'none' }}>Show all roles</Link></>
              : <>Showing {roles.length} {roles.length === 1 ? 'role' : 'roles'} for “{query}”. <Link href="/tools/salaries" style={{ color: '#4169E1', fontWeight: 600, textDecoration: 'none' }}>Clear search</Link></>}
          </p>
        )}

        {roles.length === 0 ? (
          <div style={{ border: '1px solid #e5e7eb', borderRadius: 12, padding: 28, textAlign: 'center', color: '#64748b' }}>
            <p style={{ margin: '0 0 12px', fontSize: 15, color: '#0f172a', fontWeight: 600 }}>No matching salary guides</p>
            <p style={{ margin: '0 0 16px', fontSize: 14 }}>Try a broader job title, or browse the full list.</p>
            <Link href="/tools/salaries" style={{ color: '#4169E1', fontWeight: 600, textDecoration: 'none' }}>Reset search</Link>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 16 }}>
            {roles.map(role => (
              <Link key={role.slug} href={`/tools/salaries/${role.slug}`} style={{ textDecoration: 'none', border: '0.5px solid #e5e7eb', borderRadius: 12, padding: '20px 20px', background: '#fff', display: 'block', transition: 'border-color 0.15s' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', letterSpacing: '0.06em', marginBottom: 8 }}>{role.category.toUpperCase()}</div>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>{role.title}</div>
                <div style={{ fontSize: 13, color: '#4169E1', display: 'flex', alignItems: 'center', gap: 4, marginTop: 12 }}>View salary data <ArrowRight size={12} /></div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section style={{ background: '#0f172a', padding: '72px 24px', textAlign: 'center', marginTop: 80 }}>
        <h2 style={{ fontSize: 'clamp(22px, 3.5vw, 34px)', fontWeight: 800, color: '#fff', letterSpacing: '-0.02em', marginBottom: 16 }}>Know your number. Then negotiate it.</h2>
        <p style={{ fontSize: 16, color: '#94a3b8', maxWidth: 480, margin: '0 auto 36px' }}>Hayven helps you understand your market value and negotiate with confidence. <Link href="/ai-career-coach" style={{ color: '#fff', textDecoration: 'underline', fontWeight: 600 }}>Get career coaching on your number</Link>.</p>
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
