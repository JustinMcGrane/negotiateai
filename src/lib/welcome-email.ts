import { escapeHtml } from '@/lib/lifecycle-emails'

export async function sendWelcomeEmail(email: string, name: string) {
  const resendKey = process.env.RESEND_API_KEY
  if (!resendKey) return
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.gethayven.com'
  const firstName = escapeHtml((name.split(' ')[0] || 'there'))
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Welcome to Hayven</title></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:48px 16px;">
    <tr><td align="center">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;">
        <tr><td style="padding:0 0 24px;"><p style="margin:0;font-size:20px;font-weight:700;color:#0f172a;">Hayven</p></td></tr>
        <tr><td style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:40px 40px 32px;">
          <h1 style="margin:0 0 16px;font-size:24px;font-weight:700;color:#0f172a;">Welcome to Hayven, ${firstName}.</h1>
          <p style="margin:0 0 16px;font-size:15px;color:#475569;line-height:1.75;">Your account is live. Hayven helps you understand what you're worth, negotiate confidently, and grow your career.</p>
          <p style="margin:0 0 28px;"><a href="${appUrl}/dashboard" style="display:inline-block;padding:14px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;background:#0f172a;border-radius:8px;">Go to your dashboard →</a></p>
          <p style="margin:0;font-size:14px;color:#475569;">Questions? Email <a href="mailto:hello@gethayven.com" style="color:#4169E1;text-decoration:none;">hello@gethayven.com</a>.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'Justin from Hayven <hello@gethayven.com>',
      to: email,
      subject: `Welcome to Hayven, ${firstName}`,
      html,
    }),
  })
}
