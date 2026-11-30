import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { sendReEngagementEmail } from '@/lib/email'

export const runtime = 'nodejs'

// Runs weekly. Emails free users who signed up 14+ days ago and haven't
// been active in 14+ days and haven't received a re-engagement email yet.
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET
  const authHeader = req.headers.get('authorization')
  const vercelHeader = req.headers.get('x-vercel-cron-secret')
  if (
    cronSecret &&
    authHeader !== `Bearer ${cronSecret}` &&
    vercelHeader !== cronSecret
  ) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createServiceClient()
  const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString()

  const { data: users } = await supabase
    .from('profiles')
    .select('id, full_name, email, created_at, last_session_at, re_engagement_sent_at')
    .eq('plan', 'free')
    .lt('created_at', fourteenDaysAgo)
    .is('re_engagement_sent_at', null)
    .or(`last_session_at.is.null,last_session_at.lte.${fourteenDaysAgo}`)

  let sent = 0
  for (const u of users || []) {
    if (!u.email) continue
    try {
      const firstName = (u.full_name || u.email).split(/[ @]/)[0]
      await sendReEngagementEmail(u.email, firstName)
      await supabase
        .from('profiles')
        .update({ re_engagement_sent_at: new Date().toISOString() })
        .eq('id', u.id)
      sent++
    } catch {}
  }

  return NextResponse.json({ sent })
}
