'use client'

import { useState } from 'react'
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
        <button type="submit" disabled={loading} className="hv-auth-btn">{loading ? 'Updating…' : 'Update password'}</button>
      </form>
    </AuthCard>
  )
}
