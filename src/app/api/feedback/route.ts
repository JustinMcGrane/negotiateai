import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    const body = await req.json()
    const { rating, why, wouldRecommend, whatWouldBringBack } = body

    const svc = createServiceClient()
    await svc.from('feedback').insert({
      user_id: user?.id ?? null,
      rating,
      why,
      would_recommend: wouldRecommend,
      what_would_bring_back: whatWouldBringBack,
      created_at: new Date().toISOString(),
    })

    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[feedback]', e)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}
