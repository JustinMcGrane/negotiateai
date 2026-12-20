'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { AuthCard, AuthError, AuthSuccessIcon, authLabel } from '@/components/auth/AuthCard'

export default function ResetPasswordPage() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    const code = new URLSearchParams(window.location.search).get('code')
    async function establish() {
      if (code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
        if (exchangeError) {
          setError('This reset link is invalid or has expired. Request a new one.')
          setReady(true)
          return
        }
      }
      const { data } = await supabase.auth.getSession()
      if (!data.session) setError('Open the reset link from your email to choose a new password.')
      setReady(true)
    }
    establish()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirm) { setError('Passwords do not match'); return }
    if (password.length < 8) { setError('Password must be at least 8 characters'); return }
    setLoading(true)
    setError('')
    const supabase = createClient()
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      setError(error.message)
      setLoading(false)
    } else {
      setDone(true)
      setTimeout(() => router.push('/dashboard'), 2000)
    }
  }

  if (done) {
    return (
      <AuthCard title="Password updated">
        <AuthSuccessIcon />
        <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, textAlign: 'center', margin: 0 }}>Redirecting you to your dashboard…</p>
      </AuthCard>
    )
  }

  return (
    <AuthCard title="Set new password" subtitle="Choose a strong password for your account.">
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div>
          <label htmlFor="new-password" style={authLabel}>New password</label>
          <input id="new-password" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Min. 8 characters" required autoFocus className="hv-auth-input" />
        </div>
        <div>
          <label htmlFor="confirm-password" style={authLabel}>Confirm password</label>
          <input id="confirm-password" type="password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Repeat password" required className="hv-auth-input" />
        </div>
        {error && <AuthError message={error} />}
        <button type="submit" disabled={loading || !ready} className="hv-auth-btn">{loading ? 'Updating…' : 'Update password'}</button>
      </form>
    </AuthCard>
  )
}
