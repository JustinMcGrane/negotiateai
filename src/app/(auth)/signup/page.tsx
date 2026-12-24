'use client'
import { useState, Suspense } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import Image from 'next/image'
import { AuthSidePanel } from '@/components/AuthSidePanel'
import { getSignupCopy } from '@/lib/signup-copy'
import { getAcquisition, parseIntent, safeInternalPath, setIntent, type Intent } from '@/lib/acquisition'
import { track } from '@/lib/analytics'
import { useEffect } from 'react'

export default function SignupPage() {
  return <Suspense><SignupForm /></Suspense>
}

function SignupForm() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [confirmEmail, setConfirmEmail] = useState(false)
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const searchParams = useSearchParams()
  // Only same-site paths are honored (an attacker-supplied absolute URL here would be an open redirect).
  const redirectTo = safeInternalPath(searchParams.get('redirect'), '/onboarding')
  const earlyAccess = searchParams.get('early') === '1'
  const [intent, setIntentState] = useState<Intent | null>(parseIntent(searchParams.get('intent')))

  // Intent comes from the link that brought them here, or from the page they first landed on.
  useEffect(() => {
    const fromUrl = parseIntent(searchParams.get('intent'))
    if (fromUrl) { setIntent(fromUrl); setIntentState(fromUrl) }
    else setIntentState(getAcquisition()?.intent ?? null)
    track('signup_started', { method: 'page_view' }, { dedupeKey: 'signup_view' })
  }, [searchParams])
  const copy = getSignupCopy(intent)

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    const supabase = createClient()
    track('signup_started', { method: 'email' })
    if (password.length < 8) {
      setError('Password must be at least 8 characters')
      setLoading(false)
      return
    }
    const callback = new URL('/auth/callback', window.location.origin)
    callback.searchParams.set('next', redirectTo)
    if (intent) callback.searchParams.set('intent', intent)
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: callback.toString(),
        data: { name, ...(intent ? { acquisition_intent: intent } : {}) },
      },
    })
    if (error) {
      track('signup_failed', { method: 'email', failure: /registered|exists/i.test(error.message) ? 'already_registered' : /password/i.test(error.message) ? 'weak_password' : 'other' })
      setError(error.message)
      setLoading(false)
    } else if (!data.session) {
      setConfirmEmail(true)
      setLoading(false)
    } else {
      if (data.user) track('signup_completed', { method: 'email' })
      fetch('/api/welcome', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name }),
      }).catch(() => {})
      router.push(redirectTo)
      router.refresh()
    }
  }

  const handleGoogleSignup = async () => {
    track('signup_started', { method: 'google' })
    const supabase = createClient()
    const callback = new URL('/auth/callback', window.location.origin)
    callback.searchParams.set('next', redirectTo)
    if (intent) callback.searchParams.set('intent', intent)
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: callback.toString() },
    })
  }

  const inp: React.CSSProperties = {
    height: 44, width: '100%', background: '#fff',
    border: '1px solid #e2e8f0', borderRadius: 10,
    padding: '0 14px', fontSize: 14, outline: 'none',
    boxSizing: 'border-box',
  }
  const lbl: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 6, display: 'block' }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', width: '100%' }}>
      <style>{`
        @media (max-width: 768px) {
          .signup-form-panel { flex: 1 !important; padding: 40px 24px !important; }
          .signup-right-panel { display: none !important; }
        }
      `}</style>

      {/* Left — Form */}
      <div className="signup-form-panel" style={{ flex: '0 0 480px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', padding: '32px 56px calc(88px + var(--cookie-banner-height, 0px))', background: '#fff', minHeight: '100vh', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 44 }}>
          <Link href="/">
            <Image src="/logo.svg" alt="Hayven" width={200} height={56} style={{ objectFit: 'contain' }} priority />
          </Link>
        </div>

        {confirmEmail ? (
          <>
            <h1 style={{ fontSize: 26, fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em', marginBottom: 6 }}>Check your email</h1>
            <p style={{ fontSize: 14, color: '#64748b', marginBottom: 28, lineHeight: 1.6 }}>
              We sent a confirmation link to <strong style={{ color: '#0f172a' }}>{email}</strong>. Open it to finish creating your account.
            </p>
            <p style={{ fontSize: 13, color: '#52647c', textAlign: 'center' }}>
              Already confirmed? <Link href="/login" style={{ color: '#0f172a', fontWeight: 600, textDecoration: 'none' }}>Sign in</Link>
            </p>
          </>
        ) : (
        <>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em', marginBottom: 6 }}>
          {copy.headline}
        </h1>
        <p style={{ fontSize: 14, color: '#64748b', marginBottom: earlyAccess ? 12 : 28, lineHeight: 1.6 }}>
          {copy.subhead}
        </p>
        {earlyAccess && (
          <p style={{ fontSize: 13, color: '#475569', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '10px 12px', marginBottom: 24, lineHeight: 1.55 }}>
            You reserved early access. Create your account to get started. Pro is $20/month — the same regular price shown on the pricing page.
          </p>
        )}

        {/* Google OAuth — primary */}
        <button
          onClick={handleGoogleSignup}
          type="button"
          style={{
            height: 50, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
            background: '#0f172a', border: 'none', borderRadius: 10,
            fontSize: 14, fontWeight: 700, color: '#fff', cursor: 'pointer', marginBottom: 14,
          }}
        >
          <svg width="18" height="18" viewBox="0 0 18 18">
            <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"/>
            <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"/>
            <path fill="#FBBC05" d="M3.964 10.707A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.707V4.961H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.039l3.007-2.332z"/>
            <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.96l3.007 2.332C4.672 5.163 6.656 3.58 9 3.58z"/>
          </svg>
          Continue with Google
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
          <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
          <span style={{ fontSize: 12, color: '#52647c', fontWeight: 500 }}>or sign up with email</span>
          <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
        </div>

        <form onSubmit={handleSignup} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label htmlFor="signup-name" style={lbl}>NAME</label>
            <input id="signup-name" type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Your name" required style={inp} autoFocus />
          </div>
          <div>
            <label htmlFor="signup-email" style={lbl}>EMAIL</label>
            <input id="signup-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required style={inp} />
          </div>
          <div>
            <label htmlFor="signup-password" style={lbl}>PASSWORD</label>
            <input id="signup-password" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Min. 8 characters" minLength={8} required style={inp} />
          </div>

          {error && (
            <div role="alert" style={{ fontSize: 13, color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '10px 14px' }}>
              {error}
            </div>
          )}

          <button type="submit" disabled={loading} style={{
            height: 46, background: '#141414', color: '#fff', border: 'none',
            borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: loading ? 'default' : 'pointer',
            opacity: loading ? 0.6 : 1, marginTop: 4,
          }}>
            {loading ? 'Creating account…' : 'Create account →'}
          </button>
        </form>

        <p style={{ marginTop: 24, fontSize: 13, color: '#52647c', textAlign: 'center' }}>
          Already have an account?{' '}
          <Link href="/login" style={{ color: '#0f172a', fontWeight: 600, textDecoration: 'none' }}>Sign in</Link>
        </p>

        <p style={{ marginTop: 28, fontSize: 11, color: '#52647c', textAlign: 'center', lineHeight: 1.6 }}>
          By creating an account you agree to our{' '}
          <Link href="/terms" style={{ color: '#52647c', textDecoration: 'underline' }}>Terms of Service</Link>
          {' '}and{' '}
          <Link href="/privacy" style={{ color: '#52647c', textDecoration: 'underline' }}>Privacy Policy</Link>.
        </p>
        </>
        )}
      </div>

      <AuthSidePanel intent={intent} className="signup-right-panel" />
    </div>
  )
}
