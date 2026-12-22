'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export function NotFoundActions() {
  const [signedIn, setSignedIn] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data }) => {
      setSignedIn(!!data.user)
    }).catch(() => setSignedIn(false))
  }, [])

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
      <Link
        href="/"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          background: '#2D6EA8',
          color: '#fff',
          padding: '11px 22px',
          borderRadius: 9,
          fontSize: 14,
          fontWeight: 600,
          textDecoration: 'none',
        }}
      >
        Back to homepage
      </Link>
      {signedIn ? (
        <Link
          href="/dashboard"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            background: '#fff',
            color: '#0f172a',
            padding: '11px 22px',
            borderRadius: 9,
            fontSize: 14,
            fontWeight: 600,
            textDecoration: 'none',
            border: '1px solid #cbd5e1',
          }}
        >
          Go to dashboard
        </Link>
      ) : (
        <>
          <Link
            href="/tools/salaries"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#fff',
              color: '#0f172a',
              padding: '11px 22px',
              borderRadius: 9,
              fontSize: 14,
              fontWeight: 600,
              textDecoration: 'none',
              border: '1px solid #cbd5e1',
            }}
          >
            Explore salary data
          </Link>
          <Link
            href="/login"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#fff',
              color: '#0f172a',
              padding: '11px 22px',
              borderRadius: 9,
              fontSize: 14,
              fontWeight: 600,
              textDecoration: 'none',
              border: '1px solid #cbd5e1',
            }}
          >
            Sign in
          </Link>
        </>
      )}
    </div>
  )
}
