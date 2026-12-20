'use client'
import { saveWorthContext } from '@/lib/worth-context'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import Image from 'next/image'

type Result = {
  message: string
  underpaid_by: number
  market_median: number
  market_range: { min: number; max: number }
  percentile: number
}

function fmt(n: number) {
  return '$' + Math.round(n).toLocaleString()
}

export function WorthClient() {
  const [title, setTitle] = useState('')
  const [location, setLocation] = useState('')
  const [salary, setSalary] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    try {
      const raw = new URLSearchParams(window.location.search).get('salary')
      if (!raw) return
      const n = Number(raw.replace(/[^0-9]/g, ''))
      if (n > 0) setSalary(String(n))
    } catch { /* ignore */ }
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const res = await fetch('/api/worth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, location, salary: Number(salary.replace(/[^0-9]/g, '')) }),
      })
      if (!res.ok) throw new Error('Failed')
      const reader = res.body?.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      while (reader) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
      }
      const resultMarker = buffer.lastIndexOf('\n\nRESULT:')
      if (resultMarker === -1) throw new Error('Failed')
      const data = JSON.parse(buffer.slice(resultMarker + 9))
      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  const isUnder = (result?.underpaid_by ?? 0) > 0

  const inp: React.CSSProperties = {
    width: '100%', padding: '11px 14px', fontSize: 14,
    border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10,
    background: 'rgba(255,255,255,0.06)', color: '#fff', outline: 'none',
    boxSizing: 'border-box',
  }

  const lbl: React.CSSProperties = {
    fontSize: 12, fontWeight: 600, color: 'rgba(255,255,255,0.5)', display: 'block', marginBottom: 6,
  }

  return (
    <div style={{ background: '#0f172a', minHeight: '100vh', fontFamily: '-apple-system, BlinkMacSystemFont, Inter, sans-serif' }}>

      {/* Header */}
      <header className="tool-landing-header" style={{
        borderBottom: '1px solid rgba(255,255,255,0.08)',
        padding: '0 24px', height: 56,
        display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative',
      }}>
        <Link href="/">
          <Image src="/logo-light.svg" alt="Hayven" width={110} height={30} style={{ objectFit: 'contain' }} />
        </Link>
        <Link href="/signup" style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)', textDecoration: 'none', fontWeight: 500, position: 'absolute', right: 24 }}>
          Sign up free →
        </Link>
      </header>

      <main style={{ maxWidth: 520, margin: '0 auto', padding: '48px 20px 80px' }}>
        <h1 style={{ fontSize: 'clamp(26px, 5vw, 36px)', fontWeight: 800, color: '#fff', letterSpacing: '-0.03em', lineHeight: 1.2, margin: '0 0 24px' }}>
          Am I underpaid? Check your market value free
        </h1>

        {/* Sarah intro */}
        <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', marginBottom: 32 }}>
          <div style={{
            width: 44, height: 44, borderRadius: '50%', flexShrink: 0,
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 18, color: '#fff', fontWeight: 700,
          }}>S</div>
          <div style={{
            background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '4px 16px 16px 16px',
            padding: '14px 18px',
          }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#fff', marginBottom: 4 }}>Sarah · AI Career Coach</div>
            <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.7)', lineHeight: 1.65 }}>
              Hi! I&apos;m Sarah. Tell me your role and what you&apos;re currently making — I&apos;ll tell you exactly where you stand in the market and whether you&apos;re leaving money on the table.
            </div>
          </div>
        </div>

        {/* Form */}
        {!result && (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label style={lbl}>Job title</label>
              <input
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="e.g. Senior Product Manager"
                required
                style={inp}
              />
            </div>
            <div>
              <label style={lbl}>Location <span style={{ fontWeight: 400, color: 'rgba(255,255,255,0.25)' }}>(optional)</span></label>
              <input
                value={location}
                onChange={e => setLocation(e.target.value)}
                placeholder="e.g. San Francisco, CA"
                style={inp}
              />
            </div>
            <div>
              <label style={lbl}>Current salary</label>
              <input
                value={salary}
                onChange={e => setSalary(e.target.value)}
                placeholder="e.g. 120,000"
                required
                style={inp}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              style={{
                marginTop: 4, padding: '13px 0', background: '#4169E1', color: '#fff',
                border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 700,
                cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              }}
            >
              {loading ? 'Sarah is analyzing...' : <><span>Check my market value</span> <ArrowRight size={14} /></>}
            </button>
          </form>
        )}

        {error && (
          <div style={{ marginTop: 16, padding: '12px 16px', background: 'rgba(220,38,38,0.15)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: 10, fontSize: 13, color: '#f87171' }}>
            {error}
          </div>
        )}

        {/* Result */}
        {result && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Sarah's message */}
            <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
              <div style={{
                width: 44, height: 44, borderRadius: '50%', flexShrink: 0,
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 18, color: '#fff', fontWeight: 700,
              }}>S</div>
              <div style={{
                background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: '4px 16px 16px 16px',
                padding: '14px 18px',
                flex: 1,
              }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#fff', marginBottom: 6 }}>Sarah · AI Career Coach</div>
                <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.7)', lineHeight: 1.7 }}>{result.message}</div>
              </div>
            </div>

            {/* Numbers card */}
            <div style={{
              background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 14, padding: '20px 20px 16px',
              marginLeft: 58,
            }}>
              {/* Range bar */}
              <div style={{ marginBottom: 18 }}>
                <div style={{ position: 'relative', height: 8, borderRadius: 99, background: 'rgba(255,255,255,0.08)', marginBottom: 10, overflow: 'visible' }}>
                  <div style={{ position: 'absolute', inset: 0, borderRadius: 99, background: 'linear-gradient(to right, #fca5a5, #fde68a 45%, #6ee7b7)' }} />
                  <div style={{
                    position: 'absolute', top: '50%', left: `${Math.min(95, Math.max(5, result.percentile))}%`,
                    transform: 'translate(-50%, -50%)',
                    width: 16, height: 16,
                    background: '#0f172a', border: '3px solid #fff',
                    borderRadius: '50%', boxShadow: '0 2px 6px rgba(0,0,0,0.4)',
                    zIndex: 1,
                  }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.25)', letterSpacing: '0.06em' }}>
                  <span>BELOW MARKET</span>
                  <span>MARKET RATE</span>
                  <span>ABOVE MARKET</span>
                </div>
              </div>

              {/* Stats */}
              {[
                { label: 'Your current salary', value: fmt(Number(salary.replace(/[^0-9]/g, ''))), color: isUnder ? '#f87171' : '#34d399' },
                { label: 'Market median', value: fmt(result.market_median), color: '#fff' },
                { label: 'Market range (25th–75th)', value: `${fmt(result.market_range.min)} – ${fmt(result.market_range.max)}`, color: 'rgba(255,255,255,0.45)' },
              ].map((row, i, arr) => (
                <div key={row.label} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '9px 0',
                  borderBottom: i < arr.length - 1 ? '1px solid rgba(255,255,255,0.06)' : 'none',
                }}>
                  <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)' }}>{row.label}</span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: row.color }}>{row.value}</span>
                </div>
              ))}

              {/* Gap callout */}
              {isUnder && (
                <div style={{
                  marginTop: 14, background: 'rgba(220,38,38,0.15)', border: '1px solid rgba(220,38,38,0.25)', borderRadius: 10, padding: '12px 14px',
                }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#f87171', letterSpacing: '0.08em', marginBottom: 3 }}>MONEY LEFT ON THE TABLE</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#f87171', letterSpacing: '-0.02em' }}>{fmt(result.underpaid_by)} / year</div>
                </div>
              )}
            </div>

            {/* Signup CTA */}
            <div style={{
              marginLeft: 58,
              background: 'linear-gradient(135deg, rgba(102,126,234,0.15) 0%, rgba(118,75,162,0.15) 100%)',
              border: '1px solid rgba(102,126,234,0.3)',
              borderRadius: 14,
              padding: '20px 20px',
            }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: '#fff', marginBottom: 6 }}>
                {isUnder ? `Our estimate: you may be paid about ${fmt(result.underpaid_by)} a year below the market median.` : 'Our estimate: you are paid at or above the market median.'}
              </div>
              <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)', lineHeight: 1.6, marginBottom: 16 }}>
                {isUnder
                  ? 'Talk to Sarah — she\'ll assess your situation and tell you exactly what to do to get that money back, whether that\'s negotiating your current salary or finding a role that pays you fairly.'
                  : 'Talk to Sarah — she\'ll show you how to protect your position, get promoted, or land an even better role.'
                }
              </div>
              <Link href="/signup?intent=salary" onClick={() => { saveWorthContext({ title: title.trim(), location: location.trim(), salary: Number(salary.replace(/[^0-9]/g, '')) }) }} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                background: '#4169E1', color: '#fff',
                borderRadius: 9, padding: '12px 0', minHeight: 44,
                fontSize: 14, fontWeight: 700, textDecoration: 'none',
              }}>
                Create a free account to talk to Sarah <ArrowRight size={14} />
              </Link>
            </div>

            {/* Try again */}
            <button
              onClick={() => { setResult(null); setTitle(''); setSalary(''); setLocation('') }}
              style={{ background: 'none', border: 'none', fontSize: 13, color: 'rgba(255,255,255,0.3)', cursor: 'pointer', textAlign: 'center', marginTop: 4 }}
            >
              ← Check a different role
            </button>
          </div>
        )}
      </main>
    </div>
  )
}
