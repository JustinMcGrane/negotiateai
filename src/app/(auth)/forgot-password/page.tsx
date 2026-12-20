'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { AuthCard, AuthError, AuthSuccessIcon, authLabel } from '@/components/auth/AuthCard'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    const supabase = createClient()
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    })
    if (error) {
      setError(error.message)
      setLoading(false)
    } else {
      setSent(true)
    }
  }

  if (sent) {
    return (
      <AuthCard title="Check your email">
        <AuthSuccessIcon />
        <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, textAlign: 'center', margin: '0 0 24px' }}>
          We sent a reset link to <strong style={{ color: '#0f172a' }}>{email}</strong>. Check your inbox and follow the link.
        </p>
        <p style={{ fontSize: 13, textAlign: 'center', margin: 0 }}>
          <Link href="/login" className="hv-auth-link">← Back to sign in</Link>
        </p>
      </AuthCard>
    )
  }

  return (
    <AuthCard title="Reset password" subtitle="Enter your email and we’ll send you a reset link.">
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div>
          <label htmlFor="email" style={authLabel}>Email</label>
          <input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required autoFocus className="hv-auth-input" />
        </div>
        {error && <AuthError message={error} />}
        <button type="submit" disabled={loading} className="hv-auth-btn">{loading ? 'Sending…' : 'Send reset link'}</button>
      </form>
      <p style={{ fontSize: 13, color: '#64748b', textAlign: 'center', margin: '24px 0 0' }}>
        Remembered it? <Link href="/login" className="hv-auth-link">Sign in</Link>
      </p>
    </AuthCard>
  )
}
