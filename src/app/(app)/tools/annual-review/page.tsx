'use client'
import Link from 'next/link'
import { ProGate } from '@/components/negotiate/ProGate'
import { useState } from 'react'
import { Copy, Check } from 'lucide-react'
import { ToolPage } from '@/components/negotiate/ToolPage'
import { readStream } from '@/lib/readStream'

type Result = { summary: string; accomplishments: string[]; gaps: string[]; askAmount: string; script: string; emailDraft: string }

export default function AnnualReviewPage() {
  const [form, setForm] = useState({ role: '', currentSalary: '', lastRaise: '', accomplishments: '', metrics: '', marketRate: '', managerRelationship: 'good' })
  const [result, setResult] = useState<Result | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copiedScript, setCopiedScript] = useState(false)
  const [copiedEmail, setCopiedEmail] = useState(false)

  function copyScript() {
    if (!result) return
    navigator.clipboard.writeText(result.script)
    setCopiedScript(true)
    setTimeout(() => setCopiedScript(false), 2000)
  }
  function copyEmail() {
    if (!result) return
    navigator.clipboard.writeText(result.emailDraft)
    setCopiedEmail(true)
    setTimeout(() => setCopiedEmail(false), 2000)
  }

  const inp: React.CSSProperties = { height: 40, border: '0.5px solid var(--color-border-secondary)', borderRadius: 8, padding: '0 12px', fontSize: 13, background: '#fff', width: '100%' }
  const sel: React.CSSProperties = { ...inp }
  const ta: React.CSSProperties = { ...inp, height: 80, padding: '10px 12px', resize: 'vertical' as const }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/annual-review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        if (data?.error === 'elite_required') setError('UPGRADE_REQUIRED')
        else setError('Generation failed. Please try again.')
        return
      }
      const data = await readStream(res)
      setResult(data as Result)
    } catch { setError('Generation failed. Please try again.') }
    setLoading(false)
  }

  return (
    <ToolPage title="Annual Review Coach" desc="Build a compelling case for your raise. Get a tailored script, talking points, and a ready-to-send follow-up email.">
      <ProGate feature="career_plan">
      <form onSubmit={submit}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 14, marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginBottom: 4 }}>JOB TITLE</div>
            <input style={inp} placeholder="Senior Product Manager" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} required />
          </div>
          <div>
            <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginBottom: 4 }}>CURRENT SALARY</div>
            <input style={inp} placeholder="$120,000" value={form.currentSalary} onChange={e => setForm({ ...form, currentSalary: e.target.value })} required />
          </div>
          <div>
            <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginBottom: 4 }}>LAST RAISE (when / how much)</div>
            <input style={inp} placeholder="18 months ago, 3%" value={form.lastRaise} onChange={e => setForm({ ...form, lastRaise: e.target.value })} />
          </div>
          <div>
            <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginBottom: 4 }}>MARKET RATE (optional)</div>
            <input style={inp} placeholder="$140k based on Glassdoor" value={form.marketRate} onChange={e => setForm({ ...form, marketRate: e.target.value })} />
          </div>
          <div>
            <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginBottom: 4 }}>MANAGER RELATIONSHIP</div>
            <select style={sel} value={form.managerRelationship} onChange={e => setForm({ ...form, managerRelationship: e.target.value })}>
              <option value="excellent">Excellent — strong advocate</option>
              <option value="good">Good — supportive</option>
              <option value="neutral">Neutral — professional</option>
              <option value="difficult">Difficult — need to manage carefully</option>
            </select>
          </div>
        </div>
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginBottom: 4 }}>KEY ACCOMPLISHMENTS THIS YEAR</div>
          <textarea style={ta} placeholder="Led migration to new architecture (saved $200k/yr), shipped 3 major features, grew team from 4 to 7..." value={form.accomplishments} onChange={e => setForm({ ...form, accomplishments: e.target.value })} required />
        </div>
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginBottom: 4 }}>METRICS &amp; IMPACT (numbers help)</div>
          <textarea style={ta} placeholder="NPS improved from 32 to 61, revenue grew 40%, reduced churn by 18%..." value={form.metrics} onChange={e => setForm({ ...form, metrics: e.target.value })} />
        </div>
        <button type="submit" disabled={loading} style={{ height: 38, padding: '0 20px', background: '#141414', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, opacity: loading ? 0.6 : 1 }}>
          {loading ? 'Building your case…' : 'Build review strategy →'}
        </button>
      </form>

      {error === 'UPGRADE_REQUIRED' && <div style={{ marginTop: 16, background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 10, padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}><div><div style={{ fontSize: 14, fontWeight: 700, color: '#92400e', marginBottom: 4 }}>Pro plan required</div><div style={{ fontSize: 13, color: '#78350f' }}>This tool is available on the Pro and Elite plans.</div></div><Link href="/upgrade" style={{ fontSize: 13, fontWeight: 700, background: '#f59e0b', color: '#fff', padding: '8px 18px', borderRadius: 8, textDecoration: 'none', flexShrink: 0 }}>Upgrade now →</Link></div>}{error && error !== 'UPGRADE_REQUIRED' && <div style={{ marginTop: 16, fontSize: 13, color: 'var(--color-danger)', background: '#FDF2F2', padding: '10px 14px', borderRadius: 8 }}>{error}</div>}

      {result && (
        <div style={{ marginTop: 32 }} className="animate-slide-up">
          <div style={{ background: 'var(--color-background-secondary)', borderRadius: 10, padding: 16, marginBottom: 16 }}>
            <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginBottom: 6 }}>ASSESSMENT</div>
            <p style={{ fontSize: 13, lineHeight: 1.7, margin: 0 }}>{result.summary}</p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: 12, marginBottom: 16 }}>
            <div style={{ background: '#ecfdf5', borderRadius: 10, padding: 16 }}>
              <div style={{ fontSize: 11, color: '#065f46', fontWeight: 600, marginBottom: 8 }}>STRONGEST POINTS TO MAKE</div>
              {result.accomplishments.map((a, i) => <div key={i} style={{ fontSize: 13, color: '#065f46', marginBottom: 4, display: 'flex', gap: 6 }}><span>✓</span>{a}</div>)}
            </div>
            <div style={{ background: '#fffbeb', borderRadius: 10, padding: 16 }}>
              <div style={{ fontSize: 11, color: '#92400e', fontWeight: 600, marginBottom: 8 }}>GAPS TO ADDRESS PROACTIVELY</div>
              {result.gaps.map((g, i) => <div key={i} style={{ fontSize: 13, color: '#92400e', marginBottom: 4, display: 'flex', gap: 6 }}><span>→</span>{g}</div>)}
            </div>
          </div>

          <div style={{ background: '#EBF5FB', borderRadius: 10, padding: 16, marginBottom: 16 }}>
            <div style={{ fontSize: 11, color: '#2D6EA8', fontWeight: 600, marginBottom: 6 }}>RECOMMENDED ASK</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#2D6EA8' }}>{result.askAmount}</div>
          </div>

          <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: 10, padding: 16, marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)' }}>CONVERSATION SCRIPT</div>
              <button onClick={copyScript} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: copiedScript ? '#16a34a' : '#64748b', background: 'transparent', border: '0.5px solid #e2e8f0', borderRadius: 6, padding: '4px 10px', cursor: 'pointer' }}>
                {copiedScript ? <Check size={12} /> : <Copy size={12} />}
                {copiedScript ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <p style={{ fontSize: 13, lineHeight: 1.8, margin: 0, whiteSpace: 'pre-wrap' }}>{result.script}</p>
          </div>

          <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: 10, padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)' }}>FOLLOW-UP EMAIL DRAFT</div>
              <button onClick={copyEmail} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: copiedEmail ? '#16a34a' : '#64748b', background: 'transparent', border: '0.5px solid #e2e8f0', borderRadius: 6, padding: '4px 10px', cursor: 'pointer' }}>
                {copiedEmail ? <Check size={12} /> : <Copy size={12} />}
                {copiedEmail ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <pre style={{ fontSize: 13, lineHeight: 1.8, margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>{result.emailDraft}</pre>
          </div>
        </div>
      )}
      </ProGate>
    </ToolPage>
  )
}
