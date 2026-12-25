'use client'
import { useEffect, useState } from 'react'
import { GOAL_LABELS, PRIMARY_GOALS, type CareerProfile, type PrimaryGoal } from '@/lib/career-profile'

const input: React.CSSProperties = {
  width: '100%', height: 42, padding: '0 12px', fontSize: 16, border: '0.5px solid var(--color-border-secondary)',
  borderRadius: 8, background: '#fff', color: 'var(--color-text-primary)', boxSizing: 'border-box',
}
const label: React.CSSProperties = { fontSize: 12, color: 'var(--color-text-secondary)', display: 'block', marginBottom: 5 }

const MEMORY_LABELS: Record<string, string> = {
  targetRole: 'Target role', currentRole: 'Current role', targetCompany: 'Target company', salaryTarget: 'Salary target',
  interviewStage: 'Interview stage', goals: 'Goals', background: 'Background', challenges: 'Challenges',
}

// Lets users review and correct their career information and Sarah's memory without repeating onboarding.
export function CareerProfileCard() {
  const [form, setForm] = useState<CareerProfile>({})
  // Keep draft text intact for validation. Untouched pay fields stay out of partial updates.
  const [salaryEdits, setSalaryEdits] = useState<Partial<Record<'currentSalaryUsd' | 'targetSalaryUsd', string>>>({})
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null)
  const [memory, setMemory] = useState<Record<string, string>>({})

  useEffect(() => {
    fetch('/api/career-profile', { cache: 'no-store' }).then(r => r.json()).then(d => { if (d.profile) setForm(d.profile); setLoaded(true) }).catch(() => setLoaded(true))
    fetch('/api/sarah-memory').then(r => r.json()).then(d => setMemory(d.memory ?? {})).catch(() => {})
  }, [])

  const set = <K extends keyof CareerProfile>(k: K, v: CareerProfile[K]) => setForm(f => ({ ...f, [k]: v }))

  async function save() {
    setSaving(true)
    setMsg(null)
    try {
      const res = await fetch('/api/career-profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile: {
          currentJobTitle: form.currentJobTitle ?? null, targetJobTitle: form.targetJobTitle ?? null,
          primaryGoal: form.primaryGoal, careerTransition: form.careerTransition ?? null,
          yearsExperience: form.yearsExperience, location: form.location ?? null,
          jobSearchStage: form.jobSearchStage,
          ...Object.fromEntries(Object.entries(salaryEdits).map(([key, value]) => [key, value === '' ? null : value])),
        } }),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(d.message)
      if (d.profile) {
        setForm(d.profile)
        setSalaryEdits({})
      }
      setMsg({ text: 'Saved. Sarah and your dashboard now use these details.', ok: true })
    } catch (e) {
      setMsg({ text: e instanceof Error && e.message ? e.message : "We couldn't save your changes. Please try again.", ok: false })
    } finally {
      setSaving(false)
    }
  }

  async function forget(key: string) {
    const res = await fetch('/api/sarah-memory', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }) })
    const d = await res.json().catch(() => null)
    if (res.ok && d) setMemory(d.memory ?? {})
  }

  const memoryEntries = Object.entries(memory).filter(([k, v]) => v && MEMORY_LABELS[k])

  return (
    <div style={{ background: '#fff', border: '0.5px solid var(--color-border-tertiary)', borderRadius: 12, padding: 24, marginBottom: 16 }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-tertiary)', marginBottom: 6, letterSpacing: '0.04em' }}>CAREER PROFILE</div>
      <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '0 0 18px', lineHeight: 1.6 }}>
        This is what Sarah and your dashboard use to personalize everything. Correct anything that is wrong. You never need to repeat onboarding.
      </p>
      {!loaded ? <div className="skeleton" style={{ height: 160, borderRadius: 8 }} /> : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: 14, marginBottom: 14 }}>
            <div>
              <label style={label} htmlFor="cp-current">What you do now</label>
              <input id="cp-current" style={input} value={form.currentJobTitle ?? ''} onChange={e => set('currentJobTitle', e.target.value)} placeholder="e.g. Sales Development Representative" />
            </div>
            <div>
              <label style={label} htmlFor="cp-target">Role you want next</label>
              <input id="cp-target" style={input} value={form.targetJobTitle ?? ''} onChange={e => set('targetJobTitle', e.target.value)} placeholder="e.g. Customer Success Manager" />
            </div>
            <div>
              <label style={label} htmlFor="cp-goal">Main goal</label>
              <select id="cp-goal" style={input} value={form.primaryGoal ?? ''} onChange={e => set('primaryGoal', (e.target.value || undefined) as PrimaryGoal | undefined)}>
                <option value="">Select</option>
                {PRIMARY_GOALS.map(g => <option key={g} value={g}>{GOAL_LABELS[g]}</option>)}
              </select>
            </div>
            <div>
              <label style={label} htmlFor="cp-change">Changing careers?</label>
              <select id="cp-change" style={input} value={form.careerTransition === true ? 'yes' : form.careerTransition === false ? 'no' : ''} onChange={e => set('careerTransition', e.target.value === 'yes' ? true : e.target.value === 'no' ? false : null)}>
                <option value="">Not sure</option>
                <option value="yes">Yes, moving to a different kind of role</option>
                <option value="no">No, staying in the same field</option>
              </select>
            </div>
            <div>
              <label style={label} htmlFor="cp-exp">Years of experience</label>
              <select id="cp-exp" style={input} value={form.yearsExperience ?? ''} onChange={e => set('yearsExperience', e.target.value || undefined)}>
                <option value="">Select</option>
                {['0-2', '3-5', '6-10', '10+'].map(x => <option key={x} value={x}>{x}</option>)}
              </select>
            </div>
            <div>
              <label style={label} htmlFor="cp-stage">Job search stage</label>
              <select id="cp-stage" style={input} value={form.jobSearchStage ?? ''} onChange={e => set('jobSearchStage', (e.target.value || undefined) as CareerProfile['jobSearchStage'])}>
                <option value="">Select</option>
                <option value="not_started">Not started</option>
                <option value="exploring">Exploring</option>
                <option value="applying">Applying</option>
                <option value="interviewing">Interviewing</option>
                <option value="offer">Have an offer</option>
              </select>
            </div>
            <div>
              <label style={label} htmlFor="cp-loc">Location</label>
              <input id="cp-loc" style={input} value={form.location ?? ''} onChange={e => set('location', e.target.value)} placeholder="e.g. Austin, TX" />
            </div>
          </div>
          <details style={{ marginBottom: 16 }}>
            <summary style={{ fontSize: 13, color: 'var(--color-text-secondary)', cursor: 'pointer', minHeight: 32 }}>Salary details (optional)</summary>
            <p style={{ fontSize: 12, color: 'var(--color-text-tertiary)', margin: '8px 0 12px', lineHeight: 1.5 }}>Only used for pay-related advice such as raises and offers. Never shown to anyone else and never sent to analytics.</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: 14 }}>
              <div>
                <label style={label} htmlFor="cp-cs">Current salary (USD / year)</label>
                <input id="cp-cs" inputMode="numeric" style={input} disabled={saving}
                  value={salaryEdits.currentSalaryUsd ?? form.currentSalaryUsd ?? ''}
                  onChange={e => setSalaryEdits({ ...salaryEdits, currentSalaryUsd: e.target.value })} placeholder="75000" />
              </div>
              <div>
                <label style={label} htmlFor="cp-ts">Target salary (USD / year)</label>
                <input id="cp-ts" inputMode="numeric" style={input} disabled={saving}
                  value={salaryEdits.targetSalaryUsd ?? form.targetSalaryUsd ?? ''}
                  onChange={e => setSalaryEdits({ ...salaryEdits, targetSalaryUsd: e.target.value })} placeholder="90000" />
              </div>
            </div>
          </details>
          {msg && <div role="status" style={{ fontSize: 13, marginBottom: 12, padding: '8px 12px', borderRadius: 7, background: msg.ok ? '#f0fdf4' : '#fef2f2', color: msg.ok ? '#15803d' : '#dc2626' }}>{msg.text}</div>}
          <button onClick={save} disabled={saving} style={{ minHeight: 42, padding: '0 20px', background: '#141414', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer', opacity: saving ? 0.6 : 1 }}>
            {saving ? 'Saving…' : 'Save career profile'}
          </button>

          {memoryEntries.length > 0 && (
            <div style={{ marginTop: 24, paddingTop: 18, borderTop: '0.5px solid var(--color-border-tertiary)' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-tertiary)', marginBottom: 6, letterSpacing: '0.04em' }}>WHAT SARAH REMEMBERS</div>
              <p style={{ fontSize: 12, color: 'var(--color-text-tertiary)', margin: '0 0 10px' }}>Remove anything that is wrong or out of date.</p>
              {memoryEntries.map(([k, v]) => (
                <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0' }}>
                  <div style={{ flex: 1, minWidth: 0, fontSize: 13, overflowWrap: 'anywhere' }}><strong>{MEMORY_LABELS[k]}:</strong> {v}</div>
                  <button onClick={() => forget(k)} aria-label={`Remove ${MEMORY_LABELS[k]}`} style={{ minWidth: 44, minHeight: 44, background: 'none', border: 'none', color: '#dc2626', fontSize: 13, cursor: 'pointer' }}>Remove</button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
