import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null

    const svc = createServiceClient()
    await svc.from('feedback_views').insert({
      user_id: user?.id ?? null,
      ip,
      created_at: new Date().toISOString(),
    })

    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ ok: true }) // never block the page
  }
}
