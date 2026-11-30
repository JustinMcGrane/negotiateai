import { Resend } from 'resend'

const FROM = process.env.RESEND_FROM_EMAIL ?? 'Hayven <hello@negotiateai.com>'
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://gethayven.com'
function getResend() { return new Resend(process.env.RESEND_API_KEY) }

export async function sendReEngagementEmail(to: string, firstName: string) {
  return getResend().emails.send({
    from: FROM,
    to,
    subject: `Quick question, ${firstName}`,
    html: `
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:520px;margin:0 auto;padding:40px 24px;color:#0f172a;">
  <div style="margin-bottom:36px;">
    <svg width="150" height="40" viewBox="0 0 180 48" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="48" height="48" rx="11" fill="#6558D3"/>
      <rect x="11" y="12" width="26" height="4.5" rx="2.25" fill="white"/>
      <rect x="11" y="21" width="18" height="4.5" rx="2.25" fill="white"/>
      <rect x="11" y="30" width="22" height="4.5" rx="2.25" fill="white"/>
      <text x="62" y="36" font-family="'Playfair Display',Georgia,serif" font-size="30" font-weight="700" fill="#1A1A2E" letter-spacing="-0.8">Hayven</text>
    </svg>
  </div>

  <p style="font-size:16px;font-weight:600;margin:0 0 16px;">Hey ${firstName},</p>

  <p style="font-size:15px;line-height:1.7;color:#475569;margin:0 0 16px;">
    You signed up for Hayven a while back — and then life happened. Totally get it.
  </p>

  <p style="font-size:15px;line-height:1.7;color:#475569;margin:0 0 24px;">
    Two minutes of your feedback would genuinely help us build something better. We'd love to know what you actually needed.
  </p>

  <a href="${APP_URL}/feedback" style="display:inline-block;background:#0f172a;color:#fff;padding:13px 28px;border-radius:9px;font-size:14px;font-weight:600;text-decoration:none;margin-bottom:28px;">
    Share quick feedback →
  </a>

  <p style="font-size:14px;line-height:1.7;color:#64748b;margin:0 0 8px;">
    Or if you want to pick up where you left off — Sarah is still here.
  </p>

  <a href="${APP_URL}/sarah" style="font-size:14px;color:#0f172a;font-weight:500;text-decoration:underline;">
    Chat with Sarah →
  </a>

  <p style="font-size:12px;color:#94a3b8;margin:40px 0 0;line-height:1.6;">
    Hayven · <a href="${APP_URL}/unsubscribe" style="color:#94a3b8;">Unsubscribe</a>
  </p>
</div>`,
  })
}

export async function sendCheckinReminder(to: string, firstName: string) {
  return getResend().emails.send({
    from: FROM,
    to,
    subject: 'Your quarterly check-in with Sarah is ready',
    html: `
      <div style="font-family: -apple-system, sans-serif; max-width: 520px; margin: 0 auto; padding: 40px 24px; color: #0f172a;">
        <p style="font-size: 16px; font-weight: 600; margin: 0 0 16px;">Hi ${firstName},</p>
        <p style="font-size: 15px; line-height: 1.6; margin: 0 0 16px; color: #475569;">
          It has been 90 days since your last check-in with Sarah. A lot can change in three months — new roles, new offers, shifting market rates.
        </p>
        <p style="font-size: 15px; line-height: 1.6; margin: 0 0 24px; color: #475569;">
          Sarah is ready to reassess where you stand and tell you what has changed in your market.
        </p>
        <a href="${process.env.NEXT_PUBLIC_APP_URL ?? 'https://gethayven.com'}/recruiter?checkin=true" style="display: inline-block; background: #141414; color: #fff; padding: 12px 24px; border-radius: 9px; font-size: 14px; font-weight: 600; text-decoration: none;">
          Start your check-in →
        </a>
        <p style="font-size: 13px; color: #94a3b8; margin: 32px 0 0;">
          You are receiving this because you are a Hayven member. <a href="${process.env.NEXT_PUBLIC_APP_URL ?? 'https://gethayven.com'}/account" style="color: #94a3b8;">Manage preferences</a>
        </p>
      </div>
    `,
  })
}

export async function sendMarketAlert(to: string, firstName: string, role: string, alert: string) {
  return getResend().emails.send({
    from: FROM,
    to,
    subject: `Market update for ${role}`,
    html: `
      <div style="font-family: -apple-system, sans-serif; max-width: 520px; margin: 0 auto; padding: 40px 24px; color: #0f172a;">
        <p style="font-size: 16px; font-weight: 600; margin: 0 0 16px;">Hi ${firstName},</p>
        <p style="font-size: 14px; font-weight: 600; color: #6366f1; margin: 0 0 12px; text-transform: uppercase; letter-spacing: 0.05em;">Market update · ${role}</p>
        <div style="background: #f8fafc; border-left: 3px solid #6366f1; padding: 16px 20px; border-radius: 0 8px 8px 0; margin-bottom: 24px;">
          <p style="font-size: 15px; line-height: 1.6; margin: 0; color: #334155;">${alert}</p>
        </div>
        <a href="${process.env.NEXT_PUBLIC_APP_URL ?? 'https://gethayven.com'}/dashboard" style="display: inline-block; background: #141414; color: #fff; padding: 12px 24px; border-radius: 9px; font-size: 14px; font-weight: 600; text-decoration: none;">
          View your dashboard →
        </a>
        <p style="font-size: 13px; color: #94a3b8; margin: 32px 0 0;">
          You are receiving this because you have market alerts enabled. <a href="${process.env.NEXT_PUBLIC_APP_URL ?? 'https://gethayven.com'}/account" style="color: #94a3b8;">Manage preferences</a>
        </p>
      </div>
    `,
  })
}
