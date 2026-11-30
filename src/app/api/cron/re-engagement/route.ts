import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { sendReEngagementEmail } from '@/lib/email'

export const runtime = 'nodejs'

// Runs weekly. Emails free users who signed up 14+ days ago and haven't
// been active in 14+ days and haven't received a re-engagement email yet.
export async function GET(req: NextRequest) {

  const supabase = createServiceClient()
  const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString()

  const { data: users, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, created_at, last_session_at, re_engagement_sent_at')
    .eq('plan', 'free')
    .lt('created_at', fourteenDaysAgo)
    .is('re_engagement_sent_at', null)
    .or(`last_session_at.is.null,last_session_at.lte."${fourteenDaysAgo}"`)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  let sent = 0
  const results: string[] = []
  for (const u of users || []) {
    if (!u.email) { results.push(`skip:no-email:${u.id}`); continue }
    try {
      const firstName = (u.full_name || u.email).split(/[ @]/)[0]
      await sendReEngagementEmail(u.email, firstName)
      await supabase
        .from('profiles')
        .update({ re_engagement_sent_at: new Date().toISOString() })
        .eq('id', u.id)
      sent++
      results.push(`sent:${u.email}`)
    } catch (e: any) {
      results.push(`error:${u.email}:${e?.message}`)
    }
  }

  return NextResponse.json({ sent, matched: users?.length ?? 0, fourteenDaysAgo, results })
}
