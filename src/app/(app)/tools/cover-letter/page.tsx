'use client'
import { useState } from 'react'
import { Sparkles, Copy, Check } from 'lucide-react'
import { Paywall } from '@/components/negotiate/Paywall'
import { useEntitlements } from '@/lib/entitlements/client'
import posthog from 'posthog-js'
import { readStream, readPaywall, PaywallError } from '@/lib/readStream'
import { track } from '@/lib/analytics'
import type { PaywallReason } from '@/lib/entitlements/policy'

export default function CoverLetterPage() {
  const [jobTitle, setJobTitle] = useState('')
  const [company, setCompany] = useState('')
  const [jobDesc, setJobDesc] = useState('')
  const [resume, setResume] = useState('')
  const [tone, setTone] = useState<'professional' | 'warm' | 'bold'>('professional')
  const [loading, setLoading] = useState(false)
  const [letter, setLetter] = useState('')
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [paywall, setPaywall] = useState<{ reason: PaywallReason; source: string } | null>(null)
  const [isPreview, setIsPreview] = useState(false)
  const [positioning, setPositioning] = useState<string[]>([])
  const ent = useEntitlements()

  async function generate() {
    if (!jobTitle.trim() || !company.trim()) return
    const gate = ent.status === 'ready' ? ent.data.features.cover_letter : undefined
    if (gate && !gate.allowed) {
      setPaywall({ reason: (gate.reason ?? 'cover_letter_locked') as PaywallReason, source: 'cover_letter_page' })
      return
    }
    setLoading(true)
    setLetter('')
    setPositioning([])
    setIsPreview(false)
    setError('')
    try {
      const res = await fetch('/api/cover-letter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobTitle, company, jobDesc, resume, tone, requestId: crypto.randomUUID() }),
      })
      const pw = await readPaywall(res)
      if (pw) { setPaywall({ reason: pw.reason as PaywallReason, source: 'cover_letter_page' }); return }
      if (res.status === 400) {
        const body = await res.json().catch(() => ({}))
        setError(typeof body.message === 'string' ? body.message : 'Please check your details and try again.')
        return
      }
      if (!res.ok) throw new Error('request failed')
      const data = await readStream(res)
      posthog.capture('cover_letter_generated', { tone })
      track('cover_letter_generated', { tone, preview: data.preview === true })
      track('first_value_received', { feature: 'cover_letter' }, { dedupeKey: 'first_value' })
      setLetter((data.letter as string) || '')
      setIsPreview(data.preview === true)
      setPositioning(Array.isArray(data.positioning) ? (data.positioning as string[]) : [])
      ent.refresh()
    } catch (err) {
      if (err instanceof PaywallError) { setPaywall({ reason: err.reason as PaywallReason, source: 'cover_letter_page' }); return }
      const msg = err instanceof Error ? err.message : ''
      setError(msg.includes('not been charged') ? msg : 'Generation failed. You have not been charged — please try again.')
    } finally {
      setLoading(false)
    }
  }

  function copy() {
    navigator.clipboard.writeText(letter)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const inputStyle = {
    width: '100%', padding: '10px 14px', fontSize: 14,
    background: 'var(--color-background-secondary)',
    border: '0.5px solid var(--color-border-tertiary)',
    borderRadius: 8, color: 'var(--color-text-primary)', outline: 'none',
    boxSizing: 'border-box' as const,
  }

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', padding: '32px 24px' }}>
      {paywall && (
        <Paywall reason={paywall.reason} source={paywall.source} returnPath="/tools/cover-letter" onClose={() => setPaywall(null)}
          context={{ trialDays: ent.status === 'ready' ? ent.data.trialDays : 0 }} />
      )}
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>Cover Letter Generator</h1>
        <p style={{ color: 'var(--color-text-secondary)', marginTop: 8, fontSize: 14 }}>
          Generate a tailored cover letter for a specific job. Your first one is a free preview: a personalized opening and recommended positioning.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: 16, marginBottom: 16 }}>
        <div>
          <label style={{ fontSize: 13, fontWeight: 500, display: 'block', marginBottom: 6 }}>Job Title *</label>
          <input value={jobTitle} onChange={e => setJobTitle(e.target.value)} placeholder="Senior Product Manager" style={inputStyle} />
        </div>
        <div>
          <label style={{ fontSize: 13, fontWeight: 500, display: 'block', marginBottom: 6 }}>Company *</label>
          <input value={company} onChange={e => setCompany(e.target.value)} placeholder="Stripe" style={inputStyle} />
        </div>
      </div>

      <div style={{ marginBottom: 16 }}>
        <label style={{ fontSize: 13, fontWeight: 500, display: 'block', marginBottom: 6 }}>Tone</label>
        <div style={{ display: 'flex', gap: 8 }}>
          {(['professional', 'warm', 'bold'] as const).map(t => (
            <button
              key={t}
              onClick={() => setTone(t)}
              style={{
                padding: '7px 16px', fontSize: 13, borderRadius: 7, cursor: 'pointer',
                border: tone === t ? '1.5px solid #141414' : '0.5px solid var(--color-border-tertiary)',
                background: tone === t ? '#141414' : 'transparent',
                color: tone === t ? '#fff' : 'var(--color-text-secondary)',
                fontWeight: tone === t ? 500 : 400,
                textTransform: 'capitalize',
              }}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div style={{ marginBottom: 16 }}>
        <label style={{ fontSize: 13, fontWeight: 500, display: 'block', marginBottom: 6 }}>Job Description (optional but recommended)</label>
        <textarea
          value={jobDesc}
          onChange={e => setJobDesc(e.target.value)}
          placeholder="Paste the job description here…"
          rows={6}
          style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.6 }}
        />
      </div>

      <div style={{ marginBottom: 24 }}>
        <label style={{ fontSize: 13, fontWeight: 500, display: 'block', marginBottom: 6 }}>Your Background (optional)</label>
        <textarea
          value={resume}
          onChange={e => setResume(e.target.value)}
          placeholder="Paste key highlights from your resume or describe your background…"
          rows={5}
          style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.6 }}
        />
      </div>

      <button
        onClick={generate}
        disabled={!jobTitle || !company || loading}
        style={{
          background: '#141414', color: '#fff', border: 'none',
          borderRadius: 8, padding: '12px 24px', fontSize: 14, fontWeight: 500,
          cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
          opacity: !jobTitle || !company || loading ? 0.5 : 1,
        }}
      >
        <Sparkles size={15} />
        {loading ? 'Generating…' : 'Generate Cover Letter'}
      </button>

      {error && (
        <div style={{ marginTop: 16, fontSize: 13, color: '#dc2626', background: '#fef2f2', border: '0.5px solid rgba(220,38,38,0.2)', borderRadius: 8, padding: '10px 14px' }}>
          {error}
        </div>
      )}

      {letter && (
        <div style={{ marginTop: 40 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>{isPreview ? 'Your cover letter preview' : 'Your Cover Letter'}</h2>
            <button
              onClick={copy}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                background: 'var(--color-background-secondary)',
                border: '0.5px solid var(--color-border-tertiary)',
                borderRadius: 7, padding: '7px 14px', fontSize: 13, cursor: 'pointer',
                color: 'var(--color-text-primary)',
              }}
            >
              {copied ? <Check size={13} color="#10b981" /> : <Copy size={13} />}
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <div style={{
            background: 'var(--color-background-secondary)',
            border: '0.5px solid var(--color-border-tertiary)',
            borderRadius: 12, padding: 24,
            fontSize: 14, lineHeight: 1.8, whiteSpace: 'pre-wrap',
            color: 'var(--color-text-primary)',
          }}>
            {letter}
          </div>
          {isPreview && positioning.length > 0 && (
            <div style={{ marginTop: 16, background: 'var(--color-background-secondary)', border: '0.5px solid var(--color-border-tertiary)', borderRadius: 12, padding: 20 }}>
              <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.04em', color: 'var(--color-text-tertiary)', marginBottom: 8 }}>RECOMMENDED POSITIONING</div>
              {positioning.map((p, i) => <div key={i} style={{ fontSize: 14, lineHeight: 1.6, marginBottom: 6 }}>• {p}</div>)}
            </div>
          )}
          {isPreview && (
            <button
              onClick={() => { track('premium_feature_clicked', { feature: 'cover_letter_full', source: 'cover_letter_preview' }); setPaywall({ reason: 'cover_letter_locked', source: 'cover_letter_preview' }) }}
              style={{ marginTop: 16, minHeight: 44, background: 'linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)', color: '#fff', border: 'none', borderRadius: 10, padding: '12px 24px', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}
            >
              Unlock my cover letter — $20/month
            </button>
          )}
        </div>
      )}
    </div>
  )
}
