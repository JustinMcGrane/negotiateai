import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { allowRequest, clientIp } from '@/lib/rate-limit'
import { sendWelcomeEmail } from '@/lib/welcome-email'

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!allowRequest(`welcome:${user.id}:${clientIp(req)}`, 3, 60 * 60 * 1000)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
    }

    const { email, name } = await req.json()
    if (!email || String(email).toLowerCase() !== user.email.toLowerCase()) {
      return NextResponse.json({ error: 'Email does not match the signed-in account' }, { status: 403 })
    }

    await sendWelcomeEmail(user.email, typeof name === 'string' ? name : '')
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[welcome]', e)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}
