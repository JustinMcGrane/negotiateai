import { NextResponse } from 'next/server'

// Legacy invite mailer. Disabled: any signed-in user could send mail, and the
// old negotiateai.com branding is no longer used.
export async function POST() {
  return NextResponse.json({ error: 'Invites are no longer sent from this endpoint.' }, { status: 410 })
}
