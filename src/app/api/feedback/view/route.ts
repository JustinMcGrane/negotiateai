import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { allowRequest, clientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    if (!allowRequest(`feedback-view:${clientIp(req)}`, 10, 60 * 60_000)) {
      return NextResponse.json({ ok: true })
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const ip = clientIp(req)

    const svc = createServiceClient()
    await svc.from('feedback_views').insert({
      user_id: user?.id ?? null,
      ip: ip === 'unknown' ? null : ip.slice(0, 64),
      created_at: new Date().toISOString(),
    })

    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ ok: true }) // never block the page
  }
}
