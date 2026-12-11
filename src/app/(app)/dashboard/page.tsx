import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { TrendingUp, FileSearch, Play, ArrowRight, UserCircle, FileText, Search, Lock, CalendarCheck, Rocket, Briefcase, GitBranch } from 'lucide-react'
import { LocalDate } from '@/components/negotiate/LocalDate'
import { MarketAlertCard } from '@/components/negotiate/MarketAlertCard'
import { PageHeader } from '@/components/negotiate/PageHeader'

export const metadata: Metadata = { title: 'Dashboard — Hayven' }

function computeHealthScore(profile: Record<string, string> | null): number {
  if (!profile) return 42
  let score = 45
  if (profile.onboarding_role) score += 8
  if (profile.onboarding_goal) score += 5
  const expBonus: Record<string, number> = { '0-2': 0, '3-5': 8, '6-10': 14, '10+': 18 }
  score += expBonus[profile.onboarding_experience] ?? 0
  const sitBonus: Record<string, number> = { actively_looking: 5, have_offer: 12, employed: 16, casually_looking: 3 }
  score += sitBonus[profile.onboarding_situation] ?? 0
  if (profile.plan === 'pro') score += 10
  return Math.min(score, 99)
}

function healthLabel(score: number): { label: string; color: string; bg: string } {
  if (score >= 80) return { label: 'Strong', color: '#059669', bg: '#ecfdf5' }
  if (score >= 60) return { label: 'Moderate', color: '#d97706', bg: '#fffbeb' }
  return { label: 'Needs Work', color: '#dc2626', bg: '#fef2f2' }
}

type FeatureCard = {
  icon: React.ElementType
  title: string
  copy: (role: string, experience: string) => string
  iconColor: string
  iconBg: string
}

const FEATURE_CARDS: FeatureCard[] = [
  {
    icon: CalendarCheck,
    title: 'Annual Review Coach',
    copy: (role, exp) => `Get a prep plan for your ${role || 'role'} review based on your ${exp || 'current'} years of experience.`,
    iconColor: '#6366f1',
    iconBg: '#eef2ff',
  },
  {
    icon: Rocket,
    title: 'Promotion Planner',
    copy: (role) => `Build a 90-day case for your ${role ? role + ' promotion' : 'next promotion'} with milestones and talking points.`,
    iconColor: '#0891b2',
    iconBg: '#e0f2fe',
  },
  {
    icon: Briefcase,
    title: 'Competing Offer Tool',
    copy: (role) => `Use a competing offer to negotiate a raise in your ${role || 'current'} role without burning bridges.`,
    iconColor: '#059669',
    iconBg: '#ecfdf5',
  },
  {
    icon: GitBranch,
    title: 'Career Timeline',
    copy: (role, exp) => `Map your ${role || 'career'} trajectory over the next 3 years given your ${exp || 'current'} experience level.`,
    iconColor: '#7c3aed',
    iconBg: '#f5f3ff',
  },
]

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*, last_checkin_at')
    .eq('id', user.id)
    .single()

  const { data: sessions } = await supabase
    .from('sessions')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(5)

  const { data: toolUses } = await supabase
    .from('usage_tracking')
    .select('*')
    .eq('user_id', user.id)
    .order('period', { ascending: false })
    .limit(5)

  const firstName = (profile?.name || user.email || 'there').split(' ')[0]
  const plan = profile?.plan || 'free'
  const isNew = !profile?.tools_used?.length && !sessions?.length

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  const avgScore = sessions?.length
    ? Math.round(sessions.reduce((sum: number, s: { overall_score?: number }) => sum + (s.overall_score || 0), 0) / sessions.length)
    : 0
  const bestScore = sessions?.length ? Math.max(...sessions.map((s: { overall_score?: number }) => s.overall_score || 0)) : 0

  const healthScore = computeHealthScore(profile)
  const { label: healthLabelText, color: healthColor, bg: healthBg } = healthLabel(healthScore)

  const role = profile?.onboarding_role || ''
  const expMap: Record<string, string> = { '0-2': '0–2', '3-5': '3–5', '6-10': '6–10', '10+': '10+' }
  const experience = expMap[profile?.onboarding_experience] || ''

  const isPro = plan === 'pro' || plan === 'elite'
  const lastCheckin = profile?.last_checkin_at ? new Date(profile.last_checkin_at) : null
  const daysSinceCheckin = lastCheckin ? Math.floor((Date.now() - lastCheckin.getTime()) / (1000 * 60 * 60 * 24)) : null
  const checkinDue = isPro && (daysSinceCheckin === null || daysSinceCheckin >= 90)

  const userInitial = (profile?.name || user.email || '?')[0].toUpperCase()

  const cardStyle = {
    background: 'var(--color-background-secondary)',
    border: '0.5px solid var(--color-border-tertiary)',
    borderRadius: 12,
    textDecoration: 'none' as const,
  }

  return (
    <div>
      <PageHeader
        title={`${greeting}, ${firstName}`}
        userInitial={userInitial}
        plan={plan}
      />

    <div style={{ maxWidth: 860, margin: '0 auto', padding: '24px 24px 80px' }}>

      {/* Health score + check-in row */}
      <div style={{ display: 'grid', gridTemplateColumns: checkinDue ? '1fr 1fr' : '1fr', gap: 12, marginBottom: 20 }}>
        {/* Health score */}
        <div style={{ ...cardStyle, padding: '20px 24px', display: 'flex', alignItems: 'center', gap: 20 }}>
          <div style={{ textAlign: 'center', flexShrink: 0 }}>
            <div style={{ fontSize: 48, fontWeight: 800, lineHeight: 1, color: healthColor, letterSpacing: '-1px' }}>{healthScore}</div>
            <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginTop: 2 }}>/ 100</div>
          </div>
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-tertiary)', letterSpacing: '0.05em', marginBottom: 4 }}>COMP HEALTH</div>
            <span style={{ display: 'inline-block', fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: healthBg, color: healthColor, marginBottom: 6 }}>
              {healthLabelText}
            </span>
            <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: 0, lineHeight: 1.5 }}>
              {healthScore < 60
                ? 'Complete your profile to improve your position.'
                : healthScore < 80
                ? 'Use the tools below to sharpen your position.'
                : 'Keep your skills and offer data current.'}
            </p>
          </div>
        </div>

        {/* Check-in due */}
        {checkinDue && (
          <div style={{
            background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
            border: '0.5px solid #86efac',
            borderRadius: 12, padding: '20px 24px',
            display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12,
          }}>
            <div>
              <div style={{ fontSize: 11, color: '#166534', fontWeight: 700, letterSpacing: '0.05em', marginBottom: 4 }}>QUARTERLY CHECK-IN</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#14532d', marginBottom: 4 }}>
                {daysSinceCheckin === null ? "Time for your first check-in." : `${daysSinceCheckin} days since last check-in.`}
              </div>
              <div style={{ fontSize: 13, color: '#166534' }}>Let Sarah reassess your market value.</div>
            </div>
            <Link href="/recruiter?checkin=true" style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              background: '#16a34a', color: '#fff',
              padding: '9px 16px', borderRadius: 8,
              fontSize: 13, fontWeight: 600, textDecoration: 'none', alignSelf: 'flex-start',
            }}>
              Start check-in <ArrowRight size={13} />
            </Link>
          </div>
        )}
      </div>

      {/* Market alert */}
      <div style={{ marginBottom: 20 }}>
        <MarketAlertCard role={role} />
      </div>

      {/* Next step card — personalized for new users */}
      {isNew && (() => {
        const situation = profile?.onboarding_situation
        const goal = profile?.onboarding_goal

        type NextStep = { label: string; heading: string; body: string; href: string; cta: string }
        const nextStep: NextStep = (() => {
          if (situation === 'have_offer' || goal === 'negotiate') return {
            label: 'YOUR NEXT STEP',
            heading: `You have an offer — let's make sure you negotiate it.`,
            body: `Most people leave $10k–$30k on the table by accepting the first number. Use the offer evaluator to see exactly what you should counter with.`,
            href: '/tools/offer-evaluator',
            cta: 'Evaluate my offer →',
          }
          if (situation === 'actively_looking' || situation === 'casually_looking' || goal === 'new_job') return {
            label: 'YOUR NEXT STEP',
            heading: `Let's get your resume ready to land interviews.`,
            body: `Before you apply anywhere, make sure your resume passes ATS screening and positions you for the salary you want.`,
            href: '/resume',
            cta: 'Analyze my resume →',
          }
          if (goal === 'raise') return {
            label: 'YOUR NEXT STEP',
            heading: `Ready to ask for a raise? Let's build your case.`,
            body: `The raise request builder helps you put together a compelling argument backed by market data.`,
            href: '/tools/raise-builder',
            cta: 'Build my raise request →',
          }
          return {
            label: 'YOUR NEXT STEP',
            heading: `Start with your compensation health score.`,
            body: `Your score is ${healthScore}/100. Let's figure out what's holding it back and improve your position.`,
            href: '/tools/comp-analyzer',
            cta: 'Analyze my compensation →',
          }
        })()

        return (
          <div style={{
            background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)',
            borderRadius: 14, padding: '24px 28px', marginBottom: 20,
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            flexWrap: 'wrap', gap: 16,
          }}>
            <div>
              <div style={{ fontSize: 10, color: '#a5b4fc', fontWeight: 700, letterSpacing: '0.07em', marginBottom: 6 }}>{nextStep.label}</div>
              <h2 style={{ fontSize: 17, fontWeight: 700, color: '#fff', margin: '0 0 6px', maxWidth: 420 }}>{nextStep.heading}</h2>
              <p style={{ fontSize: 13, color: '#c7d2fe', margin: 0, lineHeight: 1.6, maxWidth: 400 }}>{nextStep.body}</p>
            </div>
            <Link href={nextStep.href} style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              background: '#fff', color: '#1e1b4b',
              padding: '11px 20px', borderRadius: 9,
              fontSize: 13, fontWeight: 700, textDecoration: 'none',
              flexShrink: 0,
            }}>
              {nextStep.cta}
            </Link>
          </div>
        )
      })()}

      {/* Stats for returning users */}
      {!isNew && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 20 }}>
          {[
            { value: profile?.tools_used?.length || 0, label: 'Tools used' },
            { value: profile?.sessions_used || 0, label: 'Sessions' },
            { value: bestScore || '—', label: 'Best score' },
            { value: avgScore || '—', label: 'Avg score' },
          ].map((m) => (
            <div key={m.label} style={{ ...cardStyle, padding: '14px 16px', textAlign: 'center' }}>
              <div style={{ fontSize: 22, fontWeight: 700 }}>{m.value}</div>
              <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginTop: 2 }}>{m.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Tools grid — Career Hub + Negotiation Tools merged */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 12, color: 'var(--color-text-tertiary)', letterSpacing: '0.05em' }}>TOOLS</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 8 }}>
          {[
            { href: '/recruiter', icon: UserCircle, color: '#6366f1', bg: '#eef2ff', name: 'Career Coach', desc: 'Chat with Sarah' },
            { href: '/resume', icon: FileText, color: '#0891b2', bg: '#e0f2fe', name: 'Resume', desc: 'Analyze & save resumes' },
            { href: '/jobs', icon: Search, color: '#059669', bg: '#ecfdf5', name: 'Job Search', desc: 'Find roles that fit you' },
            { href: '/tools/comp-analyzer', icon: TrendingUp, color: '#4A90D9', bg: '#EBF5FB', name: 'Comp Analyzer', desc: 'See your market rate' },
            { href: '/tools/offer-evaluator', icon: FileSearch, color: '#7c3aed', bg: '#f5f3ff', name: 'Offer Evaluator', desc: 'Score any job offer' },
            { href: '/tools/simulator', icon: Play, color: '#d97706', bg: '#fffbeb', name: 'Negotiation Sim', desc: 'Practice with AI' },
          ].map((t) => (
            <Link key={t.href} href={t.href} className="portal-card" style={{
              ...cardStyle,
              padding: '14px 16px',
              display: 'flex', gap: 12, alignItems: 'center',
            }}>
              <div style={{ width: 34, height: 34, background: t.bg, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <t.icon size={15} color={t.color} />
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)' }}>{t.name}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)', marginTop: 1 }}>{t.desc}</div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Pro feature cards */}
      {(() => {
        const isElite = plan === 'elite' || plan === 'pro'
        const cardLinks: Record<string, string> = {
          'Annual Review Coach': '/tools/annual-review',
          'Promotion Planner': '/tools/promotion-planner',
          'Competing Offer Tool': '/tools/competing-offer',
          'Career Timeline': '/tools/career-timeline',
        }
        return (
          <div style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-text-tertiary)', letterSpacing: '0.05em' }}>
                {isElite ? 'PRO TOOLS' : 'PRO FEATURES'}
              </div>
              {!isElite && <Link href="/account/billing" style={{ fontSize: 12, color: '#6366f1', textDecoration: 'none', fontWeight: 500 }}>Upgrade →</Link>}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 8 }}>
              {FEATURE_CARDS.map((card) => (
                <Link key={card.title} href={isElite ? (cardLinks[card.title] || '/upgrade') : '/account/billing'} style={{ textDecoration: 'none' }}>
                  <div className="portal-card" style={{
                    ...cardStyle,
                    padding: 16,
                    opacity: isElite ? 1 : 0.8,
                    position: 'relative',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
                      <div style={{ width: 34, height: 34, background: card.iconBg, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <card.icon size={15} color={card.iconColor} />
                      </div>
                      {!isElite && (
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: 3,
                          fontSize: 10, fontWeight: 700, color: '#6366f1',
                          background: '#eef2ff', borderRadius: 20, padding: '2px 7px',
                        }}>
                          <Lock size={8} /> PRO
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: 3 }}>{card.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)', lineHeight: 1.5 }}>
                      {card.copy(role, experience)}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )
      })()}

      {/* Recent activity */}
      {(toolUses?.length || 0) > 0 && (() => {
        const toolNames: Record<string, string> = {
          'comp-analyze': 'Compensation Analyzer',
          'offer-evaluate': 'Offer Evaluator',
          'counter-offer': 'Counter-Offer Builder',
          'objection-handler': 'Objection Handler',
          'raise-builder': 'Raise Request Builder',
          'playbook': 'Negotiation Playbook',
          'equity-calc': 'Equity Calculator',
          'cost-calculator': 'Cost of Not Negotiating',
          'cover-letter': 'Cover Letter Generator',
          'interview-coach': 'Interview Salary Coach',
          'annual-review': 'Annual Review Coach',
          'promotion-planner': 'Promotion Planner',
          'competing-offer': 'Competing Offer Tool',
          'career-timeline': 'Career Timeline',
        }
        return (
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 12, color: 'var(--color-text-tertiary)', letterSpacing: '0.05em' }}>RECENT ACTIVITY</div>
            <div style={{ ...cardStyle, overflow: 'hidden' }}>
              {toolUses?.map((use: { feature: string; period: string; count: number }, i: number) => (
                <div key={`${use.feature}-${use.period}`} style={{
                  padding: '11px 16px',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  borderBottom: i < (toolUses.length - 1) ? '0.5px solid var(--color-border-tertiary)' : 'none',
                }}>
                  <div style={{ fontSize: 13 }}>{toolNames[use.feature] ?? use.feature}</div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)' }}>
                    {use.count} {use.count === 1 ? 'use' : 'uses'} · {use.period}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      })()}

      {/* Upgrade banner */}
      {plan === 'free' && !isNew && (
        <div style={{
          background: '#141414', color: '#fff', borderRadius: 12, padding: '20px 24px',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12,
        }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 3 }}>You are on the free plan</div>
            <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.55)' }}>
              Upgrade for unlimited Sarah, resume builder, and all Pro tools.
            </div>
          </div>
          <Link href="/account/billing" style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            background: '#fff', color: '#141414',
            padding: '9px 16px', borderRadius: 8,
            fontSize: 13, fontWeight: 700, textDecoration: 'none',
          }}>
            Upgrade to Pro <ArrowRight size={13} />
          </Link>
        </div>
      )}
    </div>
    </div>
  )
}
