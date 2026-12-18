import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { parseIntent, safeInternalPath } from '@/lib/acquisition'
import { saveCareerProfile } from '@/lib/career-profile-server'
import { serverTrack } from '@/lib/analytics-server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  // Only same-site paths are allowed. `${origin}${next}` with an attacker-supplied value could otherwise leave the site.
  const requestedNext = searchParams.get('next')
  const intent = parseIntent(searchParams.get('intent'))

  if (code) {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      const user = data?.user
      let isNewUser = false
      if (user?.email) {
        const createdAt = new Date(user.created_at).getTime()
        isNewUser = Date.now() - createdAt < 60_000
        if (isNewUser) {
          // Send welcome email only on first signup
          const name = user.user_metadata?.full_name || user.user_metadata?.name || ''
          fetch(`${origin}/api/welcome`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: user.email, name }),
          }).catch(() => {})
        }
      }
      if (user) {
        const provider = String(user.app_metadata?.provider ?? 'email')
        if (isNewUser && provider === 'google') await serverTrack('google_signup_completed', user.id, {}, `g:${user.id}`)
        if (isNewUser && provider === 'email') await serverTrack('email_verification_completed', user.id, {}, `e:${user.id}`)
      }
      // Remember why they came, so onboarding and the first tool match it (kept even if they open the link on another device).
      if (user && intent) {
        await saveCareerProfile(supabase, user.id, { acquisitionIntent: intent }).catch(() => {})
      }
      const fallback = isNewUser ? '/onboarding' : '/dashboard'
      return NextResponse.redirect(`${origin}${safeInternalPath(requestedNext, fallback)}`)
    }
  }

  return NextResponse.redirect(`${origin}/login?error=oauth`)
}
