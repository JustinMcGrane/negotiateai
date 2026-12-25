import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { buildSarahGreeting, dashboardMode, nextStep, sanitizeCareerProfileInput } from '@/lib/career-profile'
import { loadCareerProfile, saveCareerProfile } from '@/lib/career-profile-server'

export const dynamic = 'force-dynamic'

async function load(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const [{ profile: base }, { count }] = await Promise.all([
    loadCareerProfile(supabase, userId),
    supabase.from('resumes').select('id', { count: 'exact', head: true }).eq('user_id', userId),
  ])
  const profile = { ...base, hasResume: (count ?? 0) > 0 }
  return { profile, greeting: buildSarahGreeting(profile), mode: dashboardMode(profile), next: nextStep(profile) }
}

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ profile: null })
    return NextResponse.json(await load(supabase, user.id))
  } catch (err) {
    console.error('[career-profile] GET error:', err)
    return NextResponse.json({ profile: null })
  }
}

// Users can correct their career info at any time (account settings, onboarding, or from a paywall-free flow).
export async function PUT(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await req.json().catch(() => null)
    const raw = body?.profile ?? body
    const input = sanitizeCareerProfileInput(raw)
    for (const key of ['currentSalaryUsd', 'targetSalaryUsd'] as const) {
      if (raw && typeof raw === 'object' && key in raw && !(key in input)) {
        const label = key === 'currentSalaryUsd' ? 'current' : 'target'
        return NextResponse.json({
          error: 'invalid_input',
          message: `Enter a ${label} salary between $10,000 and $5,000,000, or clear the field.`,
        }, { status: 400 })
      }
    }
    if (Object.keys(input).length === 0) return NextResponse.json({ error: 'invalid_input', message: 'Nothing to update.' }, { status: 400 })

    // Only the fields that were sent are written. An omitted field is never wiped.
    const { error } = await saveCareerProfile(supabase, user.id, input)
    if (error) {
      console.error('[career-profile] PUT error:', error)
      return NextResponse.json({ error: 'save_failed', message: "We couldn't save your changes. Please try again." }, { status: 500 })
    }
    return NextResponse.json(await load(supabase, user.id))
  } catch (err) {
    console.error('[career-profile] PUT error:', err)
    return NextResponse.json({ error: 'save_failed', message: "We couldn't save your changes. Please try again." }, { status: 500 })
  }
}
