import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { allowRequest, clientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'

const WHY_OPTIONS = new Set([
  "I didn't find it useful enough",
  'Too complicated to get started',
  'Just browsing / not ready yet',
  'Found what I needed and moved on',
  'Missing a feature I needed',
  'Other',
])

export async function POST(req: NextRequest) {
  try {
    if (!allowRequest(`feedback:${clientIp(req)}`, 5, 60 * 60_000)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    const body = await req.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'invalid_input' }, { status: 400 })
    }

    const rating = body.rating
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ error: 'invalid_input' }, { status: 400 })
    }

    const why = body.why == null || body.why === '' ? null : body.why
    if (why !== null && (typeof why !== 'string' || !WHY_OPTIONS.has(why))) {
      return NextResponse.json({ error: 'invalid_input' }, { status: 400 })
    }

    const wouldRecommend = body.wouldRecommend
    if (wouldRecommend !== null && wouldRecommend !== undefined && typeof wouldRecommend !== 'boolean') {
      return NextResponse.json({ error: 'invalid_input' }, { status: 400 })
    }

    const whatWouldBringBack = body.whatWouldBringBack == null ? '' : body.whatWouldBringBack
    if (typeof whatWouldBringBack !== 'string' || whatWouldBringBack.length > 2000) {
      return NextResponse.json({ error: 'invalid_input' }, { status: 400 })
    }

    const svc = createServiceClient()
    await svc.from('feedback').insert({
      user_id: user?.id ?? null,
      rating,
      why,
      would_recommend: wouldRecommend ?? null,
      what_would_bring_back: whatWouldBringBack,
      created_at: new Date().toISOString(),
    })

    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[feedback]', e)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}
