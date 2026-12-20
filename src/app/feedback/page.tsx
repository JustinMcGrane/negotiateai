'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'

const WHY_OPTIONS = [
  "I didn't find it useful enough",
  "Too complicated to get started",
  "Just browsing / not ready yet",
  "Found what I needed and moved on",
  "Missing a feature I needed",
  "Other",
]

export default function FeedbackPage() {
  useEffect(() => {
    fetch('/api/feedback/view', { method: 'POST' })
  }, [])

  const [rating, setRating] = useState(0)
  const [hovered, setHovered] = useState(0)
  const [why, setWhy] = useState('')
  const [wouldRecommend, setWouldRecommend] = useState<boolean | null>(null)
  const [whatWouldBringBack, setWhatWouldBringBack] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating, why, wouldRecommend, whatWouldBringBack }),
    })
    setSubmitted(true)
    setSubmitting(false)
  }

  if (submitted) {
    return (
      <div style={{ minHeight: '100vh', background: '#fafafa', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 16px' }}>
        <div style={{ maxWidth: 480, textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 20 }}>🙏</div>
          <h1 style={{ fontSize: 24, fontWeight: 700, color: '#0f172a', margin: '0 0 12px' }}>Thank you</h1>
          <p style={{ fontSize: 15, color: '#64748b', lineHeight: 1.7, margin: '0 0 32px' }}>
            Your feedback genuinely helps us build something better. We read every response.
          </p>
          <Link href="/ai-career-coach" style={{ display: 'inline-block', background: '#0f172a', color: '#fff', padding: '12px 24px', borderRadius: 9, fontSize: 14, fontWeight: 600, textDecoration: 'none' }}>
            Try Sarah again →
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: '#fafafa', padding: '60px 16px' }}>
      <div style={{ maxWidth: 520, margin: '0 auto' }}>
        <Link href="/" style={{ fontSize: 13, color: '#94a3b8', textDecoration: 'none', display: 'block', marginBottom: 40 }}>← Hayven</Link>

        <h1 style={{ fontSize: 26, fontWeight: 700, color: '#0f172a', letterSpacing: '-0.02em', margin: '0 0 8px' }}>Quick feedback</h1>
        <p style={{ fontSize: 15, color: '#64748b', margin: '0 0 40px', lineHeight: 1.6 }}>
          Two minutes. Genuinely helps us build something worth coming back to.
        </p>

        <form onSubmit={handleSubmit}>
          {/* Star rating */}
          <div style={{ marginBottom: 32 }}>
            <label style={{ display: 'block', fontSize: 14, fontWeight: 600, color: '#0f172a', marginBottom: 12 }}>
              Overall, how would you rate Hayven?
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              {[1, 2, 3, 4, 5].map(n => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  onMouseEnter={() => setHovered(n)}
                  onMouseLeave={() => setHovered(0)}
                  style={{
                    fontSize: 32,
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    padding: 0,
                    opacity: (hovered || rating) >= n ? 1 : 0.3,
                    transition: 'opacity 0.1s',
                  }}
                >
                  ★
                </button>
              ))}
            </div>
          </div>

          {/* Why stopped */}
          <div style={{ marginBottom: 32 }}>
            <label style={{ display: 'block', fontSize: 14, fontWeight: 600, color: '#0f172a', marginBottom: 12 }}>
              Why did you stop using Hayven?
            </label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {WHY_OPTIONS.map(opt => (
                <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 14, color: '#334155' }}>
                  <input
                    type="radio"
                    name="why"
                    value={opt}
                    checked={why === opt}
                    onChange={() => setWhy(opt)}
                    style={{ accentColor: '#0f172a' }}
                  />
                  {opt}
                </label>
              ))}
            </div>
          </div>

          {/* What would bring back */}
          <div style={{ marginBottom: 32 }}>
            <label style={{ display: 'block', fontSize: 14, fontWeight: 600, color: '#0f172a', marginBottom: 8 }}>
              What would bring you back or make it more useful?
            </label>
            <textarea
              value={whatWouldBringBack}
              onChange={e => setWhatWouldBringBack(e.target.value)}
              placeholder="Anything you wish it did differently..."
              rows={3}
              style={{
                width: '100%',
                padding: '10px 12px',
                fontSize: 14,
                color: '#0f172a',
                border: '1.5px solid #e2e8f0',
                borderRadius: 8,
                outline: 'none',
                resize: 'vertical',
                fontFamily: 'inherit',
                boxSizing: 'border-box',
              }}
            />
          </div>

          {/* Would recommend */}
          <div style={{ marginBottom: 40 }}>
            <label style={{ display: 'block', fontSize: 14, fontWeight: 600, color: '#0f172a', marginBottom: 12 }}>
              Would you recommend Hayven to a friend or colleague?
            </label>
            <div style={{ display: 'flex', gap: 10 }}>
              {(['Yes', 'No'] as const).map(opt => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setWouldRecommend(opt === 'Yes')}
                  style={{
                    padding: '8px 20px',
                    borderRadius: 8,
                    fontSize: 14,
                    fontWeight: 500,
                    cursor: 'pointer',
                    border: '1.5px solid',
                    borderColor: wouldRecommend === (opt === 'Yes') ? '#0f172a' : '#e2e8f0',
                    background: wouldRecommend === (opt === 'Yes') ? '#0f172a' : '#fff',
                    color: wouldRecommend === (opt === 'Yes') ? '#fff' : '#334155',
                    transition: 'all 0.15s',
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !rating}
            style={{
              width: '100%',
              padding: '13px',
              background: '#0f172a',
              color: '#fff',
              border: 'none',
              borderRadius: 9,
              fontSize: 15,
              fontWeight: 600,
              cursor: rating ? 'pointer' : 'not-allowed',
              opacity: rating ? 1 : 0.4,
            }}
          >
            {submitting ? 'Sending...' : 'Submit feedback'}
          </button>
        </form>
      </div>
    </div>
  )
}
