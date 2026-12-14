import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { TrendingUp, FileSearch, Play, ArrowRight, UserCircle, FileText, Search, Lock, CalendarCheck, Rocket, Briefcase, GitBranch, ChevronRight } from 'lucide-react'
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

function healthLabel(score: number): { label: string; color: string } {
  if (score >= 80) return { label: 'Strong', color: '#059669' }
  if (score >= 60) return { label: 'Moderate', color: '#d97706' }
  return { label: 'Needs work', color: '#dc2626' }
}

type FeatureCard = {
  icon: React.ElementType
  title: string
  copy: (role: string, experience: string) => string
}

const FEATURE_CARDS: FeatureCard[] = [
  {
    icon: CalendarCheck,
    title: 'Annual Review Coach',
    copy: (role, exp) => `Prep plan for your ${role || 'role'} review based on ${exp || 'your'} years of experience.`,
  },
  {
    icon: Rocket,
    title: 'Promotion Planner',
    copy: (role) => `Build a 90-day case for your ${role ? role + ' promotion' : 'next promotion'}.`,
  },
  {
    icon: Briefcase,
    title: 'Competing Offer Tool',
    copy: (role) => `Leverage a competing offer to negotiate a raise in your ${role || 'current'} role.`,
  },
  {
    icon: GitBranch,
    title: 'Career Timeline',
    copy: (role, exp) => `Map your ${role || 'career'} trajectory over the next 3 years.`,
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

  if (profile && profile.onboarding_completed === false) redirect('/onboarding')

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
  const { label: healthLabelText, color: healthColor } = healthLabel(healthScore)

  const role = profile?.onboarding_role || ''
  const expMap: Record<string, string> = { '0-2': '0–2', '3-5': '3–5', '6-10': '6–10', '10+': '10+' }
  const experience = expMap[profile?.onboarding_experience] || ''

  const isPro = plan === 'pro' || plan === 'elite'
  const lastCheckin = profile?.last_checkin_at ? new Date(profile.last_checkin_at) : null
  const daysSinceCheckin = lastCheckin ? Math.floor((Date.now() - lastCheckin.getTime()) / (1000 * 60 * 60 * 24)) : null
  const checkinDue = isPro && (daysSinceCheckin === null || daysSinceCheckin >= 90)

  const userInitial = (profile?.name || user.email || '?')[0].toUpperCase()

  const goalMap: Record<string, string> = {
    negotiate: 'Negotiate a job offer',
    raise: 'Ask for a raise',
    new_job: 'Land a new job',
    promotion: 'Get promoted',
  }
  const goalText = goalMap[profile?.onboarding_goal] || null
  const situationMap: Record<string, string> = {
    have_offer: 'Currently evaluating an offer',
    actively_looking: 'Actively job searching',
    casually_looking: 'Open to opportunities',
    employed: 'Currently employed',
  }
  const situationText = situationMap[profile?.onboarding_situation] || null

  const card = {
    background: '#fff',
    border: '1px solid #e2e8f0',
    borderRadius: 10,
  } as const

  const tools = [
    { href: '/recruiter', icon: UserCircle, name: 'Career Coach', desc: 'Chat with Sarah' },
    { href: '/resume', icon: FileText, name: 'Resume', desc: 'Analyze & save resumes' },
    { href: '/jobs', icon: Search, name: 'Job Search', desc: 'Find roles that fit you' },
    { href: '/tools/comp-analyzer', icon: TrendingUp, name: 'Comp Analyzer', desc: 'See your market rate' },
    { href: '/tools/offer-evaluator', icon: FileSearch, name: 'Offer Evaluator', desc: 'Score any job offer' },
    { href: '/tools/simulator', icon: Play, name: 'Negotiation Sim', desc: 'Practice with AI' },
  ]

  const proCardLinks: Record<string, string> = {
    'Annual Review Coach': '/tools/annual-review',
    'Promotion Planner': '/tools/promotion-planner',
    'Competing Offer Tool': '/tools/competing-offer',
    'Career Timeline': '/tools/career-timeline',
  }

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
    <div>
      <PageHeader title={`${greeting}, ${firstName}`} userInitial={userInitial} plan={plan} />

      <div style={{ maxWidth: 820, margin: '0 auto', padding: '20px 24px 80px' }}>

        {/* Top bar: goal + health score */}
        <div style={{ ...card, padding: '18px 24px', marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div>
            {(goalText || situationText) ? (
              <>
                <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600, letterSpacing: '0.05em', marginBottom: 3 }}>
                  {goalText ? 'GOAL' : 'STATUS'}
                </div>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>{goalText || situationText}</div>
                {situationText && goalText && (
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{situationText}{role ? ` · ${role}` : ''}</div>
                )}
              </>
            ) : (
              <>
                <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600, letterSpacing: '0.05em', marginBottom: 3 }}>GETTING STARTED</div>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>Welcome to Hayven</div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>Complete your profile to personalize your experience</div>
              </>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexShrink: 0 }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 28, fontWeight: 800, color: healthColor, lineHeight: 1 }}>{healthScore}</div>
              <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>Comp Health</div>
              <div style={{ fontSize: 11, fontWeight: 600, color: healthColor }}>{healthLabelText}</div>
            </div>
            {!isNew && (
              <>
                <div style={{ width: 1, height: 40, background: '#e2e8f0' }} />
                <div style={{ display: 'flex', gap: 20 }}>
                  {[
                    { v: profile?.sessions_used || 0, l: 'Sessions' },
                    { v: bestScore || '—', l: 'Best score' },
                  ].map(m => (
                    <div key={m.l} style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: 20, fontWeight: 700, color: '#0f172a', lineHeight: 1 }}>{m.v}</div>
                      <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>{m.l}</div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Check-in due */}
        {checkinDue && (
          <div style={{
            background: '#f0fdf4', border: '1px solid #bbf7d0',
            borderRadius: 10, padding: '14px 20px', marginBottom: 16,
            display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12,
          }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#14532d', marginBottom: 2 }}>
                {daysSinceCheckin === null ? 'Time for your first check-in with Sarah' : `Quarterly check-in due — ${daysSinceCheckin} days since last session`}
              </div>
              <div style={{ fontSize: 12, color: '#166534' }}>Let Sarah reassess your market value and update your strategy.</div>
            </div>
            <Link href="/recruiter?checkin=true" style={{
              display: 'inline-flex', alignItems: 'center', gap: 5,
              background: '#16a34a', color: '#fff',
              padding: '8px 14px', borderRadius: 7,
              fontSize: 12, fontWeight: 600, textDecoration: 'none', flexShrink: 0,
            }}>
              Start check-in <ArrowRight size={12} />
            </Link>
          </div>
        )}

        {/* Market alert */}
        <div style={{ marginBottom: 16 }}>
          <MarketAlertCard role={role} />
        </div>

        {/* Next step — new users */}
        {isNew && (() => {
          const situation = profile?.onboarding_situation
          const goal = profile?.onboarding_goal
          type NS = { heading: string; body: string; href: string; cta: string }
          const ns: NS = (() => {
            if (situation === 'have_offer' || goal === 'negotiate') return {
              heading: `You have an offer — negotiate it.`,
              body: `Most people leave $10k–$30k on the table by accepting the first number.`,
              href: '/tools/offer-evaluator', cta: 'Evaluate my offer',
            }
            if (situation === 'actively_looking' || situation === 'casually_looking' || goal === 'new_job') return {
              heading: `Get your resume ready to land interviews.`,
              body: `Make sure your resume passes ATS screening and positions you for the salary you want.`,
              href: '/resume', cta: 'Analyze my resume',
            }
            if (goal === 'raise') return {
              heading: `Build your case for a raise.`,
              body: `A compelling argument backed by market data means you walk in confident.`,
              href: '/tools/raise-builder', cta: 'Build my raise request',
            }
            return {
              heading: `Start with your compensation position.`,
              body: `Your health score is ${healthScore}/100. Let's figure out what to fix first.`,
              href: '/tools/comp-analyzer', cta: 'Analyze my compensation',
            }
          })()
          return (
            <div style={{
              ...card,
              background: '#0f172a', border: 'none',
              padding: '20px 24px', marginBottom: 16,
              display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap',
            }}>
              <div>
                <div style={{ fontSize: 10, color: '#64748b', fontWeight: 700, letterSpacing: '0.07em', marginBottom: 6 }}>YOUR NEXT STEP</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#fff', marginBottom: 4 }}>{ns.heading}</div>
                <div style={{ fontSize: 13, color: '#94a3b8', lineHeight: 1.5, maxWidth: 380 }}>{ns.body}</div>
              </div>
              <Link href={ns.href} style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                background: '#fff', color: '#0f172a',
                padding: '10px 18px', borderRadius: 8,
                fontSize: 13, fontWeight: 700, textDecoration: 'none', flexShrink: 0,
              }}>
                {ns.cta} <ChevronRight size={13} />
              </Link>
            </div>
          )
        })()}

        {/* Tools */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', letterSpacing: '0.06em', marginBottom: 10 }}>TOOLS</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 1, border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden' }}>
            {tools.map((t, i) => (
              <Link key={t.href} href={t.href} className="portal-card" style={{
                background: '#fff',
                padding: '14px 16px',
                display: 'flex', gap: 12, alignItems: 'center',
                textDecoration: 'none',
                borderRight: (i + 1) % 3 !== 0 ? '1px solid #e2e8f0' : 'none',
                borderBottom: i < tools.length - 3 ? '1px solid #e2e8f0' : 'none',
              }}>
                <t.icon size={16} color="#64748b" style={{ flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#0f172a' }}>{t.name}</div>
                  <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 1 }}>{t.desc}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Pro tools */}
        {(() => {
          const isElite = plan === 'elite' || plan === 'pro'
          return (
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', letterSpacing: '0.06em' }}>
                  {isElite ? 'PRO TOOLS' : 'PRO FEATURES'}
                </div>
                {!isElite && (
                  <Link href="/account/billing" style={{ fontSize: 12, color: '#0f172a', textDecoration: 'none', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 3 }}>
                    Upgrade to Pro <ChevronRight size={11} />
                  </Link>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 1, border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden' }}>
                {FEATURE_CARDS.map((fc, i) => (
                  <Link key={fc.title} href={isElite ? (proCardLinks[fc.title] || '/upgrade') : '/account/billing'} style={{ textDecoration: 'none' }}>
                    <div className="portal-card" style={{
                      background: '#fff',
                      padding: '14px 16px',
                      borderRight: (i + 1) % 2 !== 0 ? '1px solid #e2e8f0' : 'none',
                      borderBottom: i < FEATURE_CARDS.length - 2 ? '1px solid #e2e8f0' : 'none',
                      opacity: isElite ? 1 : 0.75,
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                        <fc.icon size={15} color="#64748b" />
                        {!isElite && (
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: 3,
                            fontSize: 10, fontWeight: 700, color: '#6366f1',
                            background: '#eef2ff', borderRadius: 20, padding: '1px 7px',
                          }}>
                            <Lock size={8} /> PRO
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', marginBottom: 3 }}>{fc.title}</div>
                      <div style={{ fontSize: 12, color: '#94a3b8', lineHeight: 1.5 }}>{fc.copy(role, experience)}</div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )
        })()}

        {/* Recent activity */}
        {(toolUses?.length || 0) > 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', letterSpacing: '0.06em', marginBottom: 10 }}>RECENT ACTIVITY</div>
            <div style={{ ...card, overflow: 'hidden' }}>
              {toolUses?.map((use: { feature: string; period: string; count: number }, i: number) => (
                <div key={`${use.feature}-${use.period}`} style={{
                  padding: '11px 16px',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  borderBottom: i < (toolUses.length - 1) ? '1px solid #e2e8f0' : 'none',
                }}>
                  <div style={{ fontSize: 13, color: '#0f172a' }}>{toolNames[use.feature] ?? use.feature}</div>
                  <div style={{ fontSize: 12, color: '#94a3b8' }}>
                    {use.count} {use.count === 1 ? 'use' : 'uses'} · {use.period}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Upgrade banner — free returning users */}
        {plan === 'free' && !isNew && (
          <div style={{
            background: '#0f172a', borderRadius: 10, padding: '18px 22px',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12,
          }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#fff', marginBottom: 3 }}>Unlock the full platform</div>
              <div style={{ fontSize: 13, color: '#64748b' }}>
                Unlimited Sarah, resume builder, cover letters, and all Pro tools.
              </div>
            </div>
            <Link href="/account/billing" style={{
              display: 'inline-flex', alignItems: 'center', gap: 5,
              background: '#fff', color: '#0f172a',
              padding: '9px 16px', borderRadius: 7,
              fontSize: 13, fontWeight: 700, textDecoration: 'none',
            }}>
              Upgrade to Pro <ChevronRight size={13} />
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
