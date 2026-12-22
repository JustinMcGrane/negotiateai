import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { allowRequest, clientIp } from '@/lib/rate-limit'
import { normalizeEmail } from '@/lib/email-validation'

const EARLY_ACCESS_LIMIT = 1000

export async function GET(req: NextRequest) {
  if (!allowRequest(`newsletter-get:${clientIp(req)}`, 30, 60_000)) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  }
  const supabase = createServiceClient()
  const { count } = await supabase
    .from('early_access')
    .select('*', { count: 'exact', head: true })
  return NextResponse.json({ count: count ?? 0, limit: EARLY_ACCESS_LIMIT, full: (count ?? 0) >= EARLY_ACCESS_LIMIT })
}

export async function POST(req: NextRequest) {
  try {
    if (!allowRequest(`newsletter:${clientIp(req)}`, 5, 10 * 60_000)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
    }

    const body = await req.json().catch(() => ({}))
    const email = normalizeEmail(body?.email)
    if (!email) return NextResponse.json({ error: 'Invalid email' }, { status: 400 })

    const supabase = createServiceClient()

    const { count } = await supabase
      .from('early_access')
      .select('*', { count: 'exact', head: true })

    if ((count ?? 0) >= EARLY_ACCESS_LIMIT) {
      return NextResponse.json({ error: 'sold_out' }, { status: 410 })
    }

    const { data: existing } = await supabase
      .from('early_access')
      .select('id')
      .eq('email', email)
      .maybeSingle()

    // Duplicate signups succeed without inserting again or sending another welcome email.
    if (existing) {
      return NextResponse.json({ ok: true, duplicate: true })
    }

    const { error: insertError } = await supabase.from('early_access').insert({ email })
    if (insertError) {
      const { data: raced } = await supabase.from('early_access').select('id').eq('email', email).maybeSingle()
      if (raced) return NextResponse.json({ ok: true, duplicate: true })
      console.error('[newsletter] insert failed:', insertError)
      return NextResponse.json({ error: 'Failed' }, { status: 500 })
    }

    const beehiivKey = process.env.BEEHIIV_API_KEY
    const pubId = process.env.BEEHIIV_PUBLICATION_ID
    if (beehiivKey && pubId) {
      await fetch(`https://api.beehiiv.com/v2/publications/${pubId}/subscriptions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${beehiivKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          reactivate_existing: false,
          send_welcome_email: false,
          utm_source: 'homepage',
          utm_medium: 'early_access',
        }),
      })
    }

    const resendKey = process.env.RESEND_API_KEY
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.gethayven.com'
    if (resendKey) {
      const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Early access confirmed</title></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:48px 16px;">
    <tr><td align="center">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;">

        <!-- Logo row -->
        <tr><td style="padding:0 0 24px;">
          <p style="margin:0;font-size:20px;font-weight:700;color:#0f172a;letter-spacing:-0.03em;">Hayven</p>
        </td></tr>

        <!-- Card -->
        <tr><td style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:40px 40px 32px;">

          <!-- Badge -->
          <p style="margin:0 0 20px;display:inline-block;font-size:11px;font-weight:700;color:#16a34a;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:20px;padding:4px 12px;letter-spacing:0.05em;text-transform:uppercase;">Early access confirmed</p>

          <!-- Heading -->
          <h1 style="margin:0 0 16px;font-size:24px;font-weight:700;color:#0f172a;line-height:1.3;letter-spacing:-0.02em;">Welcome to Hayven — your early access spot is reserved.</h1>

          <!-- Body -->
          <p style="margin:0 0 12px;font-size:15px;color:#475569;line-height:1.75;">You're one of the first 1,000 members to claim early access. Hayven Pro is $20/month. Create your account to get started.</p>
          <p style="margin:0 0 32px;font-size:15px;color:#475569;line-height:1.75;">Create your account below to lock in your spot.</p>

          <!-- Button -->
          <table cellpadding="0" cellspacing="0">
            <tr><td style="border-radius:8px;background:#0f172a;">
              <a href="${appUrl}/signup?early=1" style="display:inline-block;padding:14px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;letter-spacing:-0.01em;">Create your account →</a>
            </td></tr>
          </table>

          <!-- Divider -->
          <table width="100%" cellpadding="0" cellspacing="0" style="margin:32px 0 24px;">
            <tr><td style="border-top:1px solid #f1f5f9;"></td></tr>
          </table>

          <!-- What you get -->
          <p style="margin:0 0 12px;font-size:12px;font-weight:600;color:#94a3b8;text-transform:uppercase;letter-spacing:0.05em;">What's included in Pro</p>
          <table cellpadding="0" cellspacing="0" width="100%">
            <tr><td style="padding:4px 0;font-size:14px;color:#475569;">✓&nbsp; Compensation analyzer &amp; market data</td></tr>
            <tr><td style="padding:4px 0;font-size:14px;color:#475569;">✓&nbsp; AI negotiation simulator</td></tr>
            <tr><td style="padding:4px 0;font-size:14px;color:#475569;">✓&nbsp; Counter-offer builder &amp; scripts</td></tr>
            <tr><td style="padding:4px 0;font-size:14px;color:#475569;">✓&nbsp; Equity calculator &amp; offer evaluator</td></tr>
            <tr><td style="padding:4px 0;font-size:14px;color:#475569;">✓&nbsp; All 15+ career tools</td></tr>
          </table>

        </td></tr>

        <!-- Footer -->
        <tr><td style="padding:24px 0 0;">
          <p style="margin:0;font-size:12px;color:#94a3b8;line-height:1.6;">You received this because you signed up for early access at <a href="https://www.gethayven.com" style="color:#94a3b8;text-decoration:none;">gethayven.com</a>. &nbsp;<a href="${appUrl}/unsubscribe" style="color:#94a3b8;text-decoration:underline;">Unsubscribe</a></p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`

      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: 'Hayven <hello@gethayven.com>',
          to: email,
          subject: "Your early access spot is confirmed",
          html,
        }),
      })
      await resendRes.json()
    }

    return NextResponse.json({ ok: true, spot: (count ?? 0) + 1 })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}
