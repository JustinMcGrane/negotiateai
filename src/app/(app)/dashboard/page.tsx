import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowRight, Check, ChevronRight, Lock } from 'lucide-react'
import { MarketAlertCard } from '@/components/negotiate/MarketAlertCard'
import { DashboardTracker } from '@/components/negotiate/DashboardTracker'
import { canUseFeature, getEntitlementContext } from '@/lib/entitlements/server'
import { FEATURES, FREE_JOB_APPLICATION_LIMIT, type FeatureId } from '@/lib/entitlements/policy'
import { GOAL_LABELS, buildSarahGreeting, dashboardMode, nextStep, type DashboardMode } from '@/lib/career-profile'
import { loadCareerProfile } from '@/lib/career-profile-server'
import { PageHeader } from '@/components/negotiate/PageHeader'

export const metadata: Metadata = { title: 'Dashboard — Hayven' }

type ChecklistItem = { id: string; label: string; href: string; feature: FeatureId; done: boolean }

// Checklist per audience. "done" is set only from real signals (saved results, usage, applications), never guessed.
function checklistFor(mode: DashboardMode, target: string | undefined, s: { resume: boolean; coverLetter: boolean; apps: number; practiced: boolean; comp: boolean }): ChecklistItem[] {
  const tgt = target || 'your target role'
  const apply = s.coverLetter || s.apps > 0
  const items: Record<DashboardMode, ChecklistItem[]> = {
    career_changer: [
      { id: 'skills', label: 'Identify your transferable skills', href: '/recruiter', feature: 'sarah_chat', done: false },
      { id: 'resume', label: `Optimize your resume for ${tgt}`, href: '/resume', feature: 'resume_analysis', done: s.resume },
      { id: 'gaps', label: 'Identify missing qualifications', href: '/resume', feature: 'resume_analysis', done: s.resume },
      { id: 'apply', label: 'Prepare targeted applications', href: '/tools/cover-letter', feature: 'cover_letter', done: apply },
      { id: 'interview', label: `Practice ${target ? `${target} ` : ''}interview questions`, href: '/tools/interview-coach', feature: 'interview_practice', done: s.practiced },
      { id: 'pay', label: 'Prepare for salary conversations', href: '/tools/comp-analyzer', feature: 'calculator_comp', done: s.comp },
    ],
    job_seeker: [
      { id: 'resume', label: 'Analyze your resume', href: '/resume', feature: 'resume_analysis', done: s.resume },
      { id: 'apply', label: 'Write a cover letter', href: '/tools/cover-letter', feature: 'cover_letter', done: s.coverLetter },
      { id: 'track', label: 'Track your applications', href: '/tracker', feature: 'job_tracker', done: s.apps > 0 },
      { id: 'interview', label: 'Practice an interview question', href: '/tools/interview-coach', feature: 'interview_practice', done: s.practiced },
      { id: 'pay', label: 'Check your market range', href: '/tools/comp-analyzer', feature: 'calculator_comp', done: s.comp },
    ],
    resume: [
      { id: 'resume', label: 'Analyze your resume', href: '/resume', feature: 'resume_analysis', done: s.resume },
      { id: 'apply', label: 'Write a cover letter', href: '/tools/cover-letter', feature: 'cover_letter', done: s.coverLetter },
      { id: 'track', label: 'Track your applications', href: '/tracker', feature: 'job_tracker', done: s.apps > 0 },
    ],
    offer: [
      { id: 'pay', label: 'Check the market range for your role', href: '/tools/comp-analyzer', feature: 'calculator_comp', done: s.comp },
      { id: 'eval', label: 'Evaluate your offer', href: '/tools/offer-evaluator', feature: 'negotiation_tools', done: false },
      { id: 'counter', label: 'Build your counter-offer', href: '/tools/counter-offer', feature: 'negotiation_tools', done: false },
      { id: 'practice', label: 'Practice the conversation', href: '/tools/simulator', feature: 'negotiation_tools', done: false },
    ],
    raise: [
      { id: 'pay', label: 'Check your market value', href: '/tools/comp-analyzer', feature: 'calculator_comp', done: s.comp },
      { id: 'case', label: 'Build your raise request', href: '/tools/raise-builder', feature: 'negotiation_tools', done: false },
      { id: 'sarah', label: 'Talk through your case with Sarah', href: '/recruiter', feature: 'sarah_chat', done: false },
    ],
    promotion: [
      { id: 'sarah', label: 'Talk through your case with Sarah', href: '/recruiter', feature: 'sarah_chat', done: false },
      { id: 'plan', label: 'Plan your promotion', href: '/tools/promotion-planner', feature: 'career_plan', done: false },
      { id: 'review', label: 'Prepare for your annual review', href: '/tools/annual-review', feature: 'career_plan', done: false },
    ],
    interview: [
      { id: 'practice', label: 'Practice an interview question', href: '/tools/interview-coach', feature: 'interview_practice', done: s.practiced },
      { id: 'resume', label: 'Check your resume', href: '/resume', feature: 'resume_analysis', done: s.resume },
      { id: 'sarah', label: 'Prepare with Sarah', href: '/recruiter', feature: 'sarah_chat', done: false },
    ],
    comp: [
      { id: 'pay', label: 'Check your market range', href: '/tools/comp-analyzer', feature: 'calculator_comp', done: s.comp },
      { id: 'equity', label: 'Value your equity', href: '/tools/equity-calc', feature: 'calculator_equity', done: false },
      { id: 'eval', label: 'Evaluate an offer', href: '/tools/offer-evaluator', feature: 'negotiation_tools', done: false },
    ],
    general: [
      { id: 'sarah', label: 'Tell Sarah what you are working on', href: '/recruiter', feature: 'sarah_chat', done: false },
      { id: 'resume', label: 'Analyze your resume', href: '/resume', feature: 'resume_analysis', done: s.resume },
      { id: 'pay', label: 'Check your market range', href: '/tools/comp-analyzer', feature: 'calculator_comp', done: s.comp },
    ],
  }
  return items[mode]
}

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data: profile }, ctx, { profile: career }] = await Promise.all([
    supabase.from('profiles').select('*, last_checkin_at').eq('id', user.id).single(),
    getEntitlementContext(user.id),
    loadCareerProfile(supabase, user.id),
  ])

  // New accounts that have not onboarded are sent there; existing users with an empty value are not.
  if (profile && profile.onboarding_completed === false) redirect('/onboarding')

  const [{ data: results }, { count: appCount }, { count: resumeCount }, { data: usageRows }] = await Promise.all([
    supabase.from('tool_results').select('tool, summary, updated_at').eq('user_id', user.id),
    supabase.from('job_applications').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
    supabase.from('resumes').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
    supabase.from('usage_tracking').select('feature, count').eq('user_id', user.id),
  ])

  const firstName = (profile?.name || user.email || 'there').split(' ')[0]
  const plan = profile?.plan || 'free'
  const isPro = ctx.plan === 'pro'
  const userInitial = (profile?.name || user.email || '?')[0].toUpperCase()
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  const mode = dashboardMode(career)
  const step = nextStep(career)
  const known = buildSarahGreeting(career).known
  const lastCheckin = profile?.last_checkin_at ? new Date(profile.last_checkin_at) : null
  const daysSinceCheckin = lastCheckin ? Math.floor((Date.now() - lastCheckin.getTime()) / (1000 * 60 * 60 * 24)) : null
  const checkinDue = isPro && (daysSinceCheckin === null || daysSinceCheckin >= 90)

  const byTool = Object.fromEntries((results ?? []).map(r => [r.tool, r]))
  const used = (key: string) => (usageRows ?? []).some(u => u.feature === key && (u.count ?? 0) > 0)
  const signals = {
    resume: !!byTool['resume'],
    coverLetter: !!byTool['cover_letter'],
    apps: appCount ?? 0,
    practiced: used('sarah'),
    comp: !!byTool['compensation'],
  }
  const items = checklistFor(mode, career.targetJobTitle, signals)
  const doneCount = items.filter(i => i.done).length

  // Allowance label per feature, from the same entitlement system the server enforces.
  const featureIds = Array.from(new Set(items.map(i => i.feature))) as FeatureId[]
  const decisions = Object.fromEntries(await Promise.all(featureIds.map(async f => [f, await canUseFeature(ctx, f)] as const)))
  const tag = (f: FeatureId): { text: string; tone: 'free' | 'limited' | 'pro' | 'used' } | null => {
    if (isPro) return null
    const d = decisions[f]
    const rule = FEATURES[f]
    if (rule.access === 'pro') return { text: 'Pro', tone: 'pro' }
    if (rule.access === 'open') return f === 'job_tracker' ? { text: `Free up to ${FREE_JOB_APPLICATION_LIMIT}`, tone: 'free' } : { text: 'Free', tone: 'free' }
    return d.remaining && d.remaining > 0 ? { text: `${d.remaining} free ${d.remaining === 1 ? 'use' : 'uses'} left`, tone: 'limited' } : { text: 'Free use used', tone: 'used' }
  }

  // The one most relevant locked benefit, shown only to free users.
  const upgradeCard = isPro ? null : mode === 'career_changer' || mode === 'resume' || mode === 'job_seeker'
    ? { title: `Complete your resume${career.targetJobTitle ? ` for ${career.targetJobTitle} roles` : ''}`, body: 'Pro unlocks the full rewrite, job-specific tailoring and PDF download. Your free analysis stays available.', cta: 'See what Pro includes' }
    : mode === 'offer' || mode === 'raise' || mode === 'comp'
      ? { title: 'Prepare your negotiation', body: 'Pro unlocks the offer evaluator, counter-offer builder, negotiation playbook and practice sessions.', cta: 'See what Pro includes' }
      : { title: 'Keep going with Sarah', body: 'Pro gives you unlimited coaching, full resume tools and every practice mode.', cta: 'See what Pro includes' }

  const card = { background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10 } as const
  const toneStyle = {
    free: { color: '#047857', background: '#ecfdf5' },
    limited: { color: '#1d4ed8', background: '#eff6ff' },
    pro: { color: '#6366f1', background: '#eef2ff' },
    used: { color: '#92400e', background: '#fffbeb' },
  } as const

  const marketRole = (mode === 'career_changer' ? career.targetJobTitle : career.currentJobTitle) || career.currentJobTitle || ''
  const latestResume = byTool['resume']

  return (
    <div>
      <PageHeader title={`${greeting}, ${firstName}`} userInitial={userInitial} plan={plan} />
      <DashboardTracker
        mode={mode}
        goal={career.primaryGoal ?? null}
        remainingChat={decisions['sarah_chat']?.remaining ?? null}
        isPro={isPro}
        daysSinceSignup={user.created_at ? Math.floor((Date.now() - new Date(user.created_at).getTime()) / 86400000) : null}
        internal={(process.env.INTERNAL_USER_EMAILS ?? '').toLowerCase().split(',').map(e => e.trim()).filter(Boolean).includes((user.email ?? '').toLowerCase())}
      />

      <div style={{ maxWidth: 820, margin: '0 auto', padding: '20px max(16px, env(safe-area-inset-left)) 80px' }}>

        {/* Goal and the single most valuable next step */}
        <div style={{ ...card, background: '#0f172a', border: 'none', padding: '22px 24px', marginBottom: 16 }}>
          {known && career.primaryGoal ? (
            <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 700, letterSpacing: '0.06em', marginBottom: 6 }}>
              YOUR GOAL: {GOAL_LABELS[career.primaryGoal].toUpperCase()}
              {career.currentJobTitle && career.targetJobTitle ? ` · ${career.currentJobTitle.toUpperCase()} → ${career.targetJobTitle.toUpperCase()}` : ''}
            </div>
          ) : (
            <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 700, letterSpacing: '0.06em', marginBottom: 6 }}>GETTING STARTED</div>
          )}
          <div style={{ fontSize: 18, fontWeight: 700, color: '#fff', marginBottom: 4 }}>{step.title}</div>
          <div style={{ fontSize: 13, color: '#94a3b8', lineHeight: 1.5, marginBottom: 16 }}>{step.reason}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <Link href={step.href} data-rec={`next_step:${mode}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, background: '#fff', color: '#0f172a', padding: '11px 20px', borderRadius: 8, fontSize: 14, fontWeight: 700, textDecoration: 'none' }}>
              {step.cta} <ArrowRight size={14} />
            </Link>
            <Link href="/account#career" style={{ fontSize: 12, color: '#94a3b8', textDecoration: 'underline' }}>
              {known ? 'Edit my goal' : 'Tell us your goal'}
            </Link>
          </div>
        </div>

        {/* Check-in due (Pro) */}
        {checkinDue && (
          <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10, padding: '14px 20px', marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#14532d', marginBottom: 2 }}>
                {daysSinceCheckin === null ? 'Time for your first check-in with Sarah' : `Quarterly check-in due — ${daysSinceCheckin} days since last session`}
              </div>
              <div style={{ fontSize: 12, color: '#166534' }}>Let Sarah reassess your market value and update your strategy.</div>
            </div>
            <Link href="/recruiter?checkin=true" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minHeight: 40, background: '#16a34a', color: '#fff', padding: '8px 14px', borderRadius: 7, fontSize: 12, fontWeight: 600, textDecoration: 'none', flexShrink: 0 }}>
              Start check-in <ArrowRight size={12} />
            </Link>
          </div>
        )}

        {/* Checklist: real progress toward the goal */}
        <div style={{ ...card, padding: '18px 20px', marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', letterSpacing: '0.06em' }}>YOUR PLAN</div>
            <div style={{ fontSize: 12, color: '#64748b' }}>{doneCount} of {items.length} done</div>
          </div>
          {items.map((item, i) => {
            const t = tag(item.feature)
            return (
              <Link key={item.id} href={item.href} data-rec={`plan:${item.id}`} className="portal-card" style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 48, padding: '8px 4px', textDecoration: 'none', borderTop: i === 0 ? 'none' : '1px solid #f1f5f9' }}>
                <span aria-hidden style={{ width: 20, height: 20, borderRadius: '50%', flexShrink: 0, border: item.done ? 'none' : '1.5px solid #cbd5e1', background: item.done ? '#10b981' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {item.done && <Check size={12} color="#fff" />}
                </span>
                <span style={{ flex: 1, minWidth: 0, fontSize: 14, color: item.done ? '#94a3b8' : '#0f172a', textDecoration: item.done ? 'line-through' : 'none' }}>{item.label}</span>
                {!item.done && t && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 600, borderRadius: 20, padding: '2px 9px', flexShrink: 0, ...toneStyle[t.tone] }}>
                    {t.tone === 'pro' && <Lock size={9} />}{t.text}
                  </span>
                )}
                <ChevronRight size={14} color="#cbd5e1" style={{ flexShrink: 0 }} />
              </Link>
            )
          })}
        </div>

        {/* Recently completed work */}
        {(latestResume || (resumeCount ?? 0) > 0 || (appCount ?? 0) > 0) && (
          <div style={{ ...card, padding: '16px 20px', marginBottom: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', letterSpacing: '0.06em', marginBottom: 8 }}>CONTINUE WHERE YOU LEFT OFF</div>
            {latestResume && (
              <Link href="/resume" style={{ display: 'block', padding: '8px 0', textDecoration: 'none', fontSize: 14, color: '#0f172a' }}>
                Your last resume analysis <span style={{ color: '#64748b' }}>· {latestResume.summary}</span>
              </Link>
            )}
            {(resumeCount ?? 0) > 0 && (
              <Link href="/resume" style={{ display: 'block', padding: '8px 0', textDecoration: 'none', fontSize: 14, color: '#0f172a' }}>
                {resumeCount} saved {resumeCount === 1 ? 'resume' : 'resumes'}
              </Link>
            )}
            {(appCount ?? 0) > 0 && (
              <Link href="/tracker" style={{ display: 'block', padding: '8px 0', textDecoration: 'none', fontSize: 14, color: '#0f172a' }}>
                {appCount} tracked {appCount === 1 ? 'application' : 'applications'}
              </Link>
            )}
          </div>
        )}

        {/* Market alert for the role that matters (target role for career changers) */}
        {marketRole && (
          <div style={{ marginBottom: 16 }}>
            <MarketAlertCard role={marketRole} />
          </div>
        )}

        {/* Remaining free allowances (free plan only) */}
        {!isPro && (
          <div style={{ ...card, padding: '16px 20px', marginBottom: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', letterSpacing: '0.06em', marginBottom: 10 }}>YOUR FREE ALLOWANCE</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
              {([
                ['Sarah messages', 'sarah_chat'],
                ['Resume analysis', 'resume_analysis'],
                ['Cover letter preview', 'cover_letter'],
                ['Interview practice', 'interview_practice'],
              ] as [string, FeatureId][]).map(([label, f]) => {
                const d = decisions[f] ?? null
                return (
                  <FreeRow key={f} label={label} feature={f} ctx={ctx} fallbackDecision={d} />
                )
              })}
              <div style={{ fontSize: 13 }}>
                <div style={{ color: '#64748b', fontSize: 12 }}>Tracked applications</div>
                <div style={{ fontWeight: 700, color: '#0f172a' }}>{Math.min(appCount ?? 0, FREE_JOB_APPLICATION_LIMIT)} of {FREE_JOB_APPLICATION_LIMIT}</div>
              </div>
            </div>
          </div>
        )}

        {/* One contextual upgrade (free plan only) */}
        {upgradeCard && (
          <div style={{ ...card, borderColor: '#c7d2fe', background: '#f8faff', padding: '18px 22px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ minWidth: 0, flex: '1 1 260px' }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', marginBottom: 3 }}>{upgradeCard.title}</div>
              <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.5 }}>{upgradeCard.body}</div>
            </div>
            <Link href="/account/billing" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minHeight: 44, background: '#0f172a', color: '#fff', padding: '10px 16px', borderRadius: 8, fontSize: 13, fontWeight: 700, textDecoration: 'none' }}>
              {upgradeCard.cta} <ChevronRight size={13} />
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}

// A single remaining-allowance row. The numbers come from the server's entitlement decision.
async function FreeRow({ label, fallbackDecision, ctx, feature }: { label: string; feature: FeatureId; ctx: Awaited<ReturnType<typeof getEntitlementContext>>; fallbackDecision: Awaited<ReturnType<typeof canUseFeature>> | null }) {
  const d = fallbackDecision ?? (await canUseFeature(ctx, feature))
  const left = d.remaining ?? 0
  return (
    <div style={{ fontSize: 13 }}>
      <div style={{ color: '#64748b', fontSize: 12 }}>{label}</div>
      <div style={{ fontWeight: 700, color: left > 0 ? '#0f172a' : '#92400e' }}>{left > 0 ? `${left} left` : 'Used'}</div>
    </div>
  )
}
