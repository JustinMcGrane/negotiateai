import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { sendReEngagementEmail } from '@/lib/email'

export const runtime = 'nodejs'

// One-time endpoint to send re-engagement emails to existing inactive users.
// Call with: POST /api/admin/send-re-engagement
// Protected by CRON_SECRET.
export async function POST(req: NextRequest) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createServiceClient()
  const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString()

  const { data: users } = await supabase
    .from('profiles')
    .select('id, full_name, email, created_at, last_session_at')
    .eq('plan', 'free')
    .lt('created_at', fourteenDaysAgo)
    .or(`last_session_at.is.null,last_session_at.lte.${fourteenDaysAgo}`)

  const results: { email: string; status: string }[] = []

  for (const u of users || []) {
    if (!u.email) continue
    try {
      const firstName = (u.full_name || u.email).split(/[ @]/)[0]
      await sendReEngagementEmail(u.email, firstName)
      await supabase
        .from('profiles')
        .update({ re_engagement_sent_at: new Date().toISOString() })
        .eq('id', u.id)
      results.push({ email: u.email, status: 'sent' })
    } catch (e) {
      results.push({ email: u.email, status: `failed: ${e}` })
    }
  }

  return NextResponse.json({ results, total: results.length })
}
