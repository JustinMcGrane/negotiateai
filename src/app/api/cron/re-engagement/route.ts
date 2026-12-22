import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { sendReEngagementEmail } from '@/lib/email'
import { rejectUnlessCronSecret } from '@/lib/cron-auth'

export const runtime = 'nodejs'

// Runs weekly. Emails free users who signed up 14+ days ago and haven't
// been active in 14+ days and haven't received a re-engagement email yet.
export async function GET(req: NextRequest) {
  const denied = rejectUnlessCronSecret(req)
  if (denied) return denied

  const supabase = createServiceClient()
  const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString()

  const { data: users, error } = await supabase
    .from('profiles')
    .select('id, email, plan, created_at, last_session_at, re_engagement_sent_at')
    .eq('plan', 'free')
    .lt('created_at', fourteenDaysAgo)
    .is('re_engagement_sent_at', null)
    .or(`last_session_at.is.null,last_session_at.lte.${fourteenDaysAgo}`)

  if (error) {
    console.error('[cron/re-engagement]', error)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }

  let sent = 0
  for (const u of users || []) {
    if (!u.email) continue
    try {
      const firstName = (u.email as string).split('@')[0]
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
