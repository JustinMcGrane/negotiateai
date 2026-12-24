'use client'
import { useState, useEffect, useRef } from 'react'
import { Sparkles, CheckCircle, AlertCircle, ArrowRight, ChevronDown, ChevronUp, FileText, Trash2, Upload, X, Download } from 'lucide-react'
import { ClientPageHeader } from '@/components/negotiate/ClientPageHeader'
import { Paywall } from '@/components/negotiate/Paywall'
import { useEntitlements } from '@/lib/entitlements/client'
import { readStream, readPaywall, PaywallError } from '@/lib/readStream'
import { track } from '@/lib/analytics'
import { createClient } from '@/lib/supabase/client'
import type { PaywallReason } from '@/lib/entitlements/policy'
import posthog from 'posthog-js'

type SavedResume = { id: string; title: string; created_at: string; updated_at: string }

function SavedResumes() {
  const [resumes, setResumes] = useState<SavedResume[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<{ id: string; title: string; content: string } | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [pdfLoading, setPdfLoading] = useState<string | null>(null)
  const ent = useEntitlements()
  const [paywall, setPaywall] = useState<{ reason: PaywallReason; source: string } | null>(null)

  useEffect(() => {
    fetch('/api/resumes')
      .then(r => r.json())
      .then(d => { setResumes(d.resumes ?? []); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  async function loadResume(id: string, title: string) {
    const res = await fetch(`/api/resumes/${id}`)
    if (res.ok) {
      const data = await res.json()
      setSelected({ id, title, content: data.content })
    }
  }

  async function deleteResume(id: string) {
    setDeleting(id)
    await fetch(`/api/resumes/${id}`, { method: 'DELETE' })
    setResumes(prev => prev.filter(r => r.id !== id))
    if (selected?.id === id) setSelected(null)
    setDeleting(null)
  }

  async function exportPDF(content: string, title: string, id: string) {
    // Free users keep their saved resumes; the PDF download is Pro.
    if (ent.status === 'ready' && !ent.data.isPro) {
      track('premium_feature_clicked', { feature: 'resume_download', source: 'resume_vault' })
      setPaywall({ reason: 'resume_download_locked', source: 'resume_vault' })
      return
    }
    setPdfLoading(id)
    try {
      const res = await fetch('/api/export-resume-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      })
      if (!res.ok) {
        if (await readPaywall(res)) setPaywall({ reason: 'resume_download_locked', source: 'resume_vault' })
        return
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${title.replace(/[^a-z0-9]/gi, '-').toLowerCase()}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } catch {}
    finally { setPdfLoading(null) }
  }

  if (loading) return <div style={{ padding: 40, textAlign: 'center', color: 'var(--color-text-tertiary)', fontSize: 14 }}>Loading saved resumes…</div>
  const paywallModal = paywall ? (
    <Paywall reason={paywall.reason} source={paywall.source} returnPath="/resume" onClose={() => setPaywall(null)}
      context={{ trialDays: ent.status === 'ready' ? ent.data.trialDays : 0 }} />
  ) : null

  if (selected) {
    return (
      <div>
        {paywallModal}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', color: 'var(--color-text-secondary)', cursor: 'pointer', fontSize: 13, padding: 0 }}>← Back</button>
          <span style={{ fontSize: 16, fontWeight: 600, flex: 1 }}>{selected.title}</span>
          <button
            onClick={() => exportPDF(selected.content, selected.title, selected.id)}
            disabled={pdfLoading === selected.id}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              background: 'var(--color-background-secondary)',
              border: '0.5px solid var(--color-border-tertiary)',
              borderRadius: 8, padding: '7px 14px', fontSize: 13, fontWeight: 500,
              color: 'var(--color-text-primary)', cursor: 'pointer',
              opacity: pdfLoading === selected.id ? 0.5 : 1,
            }}
          >
            <Download size={13} />
            {pdfLoading === selected.id ? 'Generating…' : 'Download PDF'}
          </button>
        </div>
        <pre style={{
          whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: 13, lineHeight: 1.7,
          background: 'var(--color-background-secondary)',
          border: '0.5px solid var(--color-border-tertiary)',
          borderRadius: 10, padding: '20px 24px',
          color: 'var(--color-text-primary)', fontFamily: 'inherit',
        }}>{selected.content}</pre>
      </div>
    )
  }

  if (resumes.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 24px' }}>
        <FileText size={36} color="var(--color-text-tertiary)" style={{ marginBottom: 12 }} />
        <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 8 }}>No saved resumes yet</div>
        <p style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
          You can revisit your latest feedback in Analyze. Uploading a resume for feedback does not save a copy here. If Sarah rewrites your resume on Pro, look for the Saved confirmation before leaving.
        </p>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {paywallModal}
      {resumes.map(r => (
        <div key={r.id} style={{
          display: 'flex', alignItems: 'center', gap: 12,
          background: 'var(--color-background-secondary)',
          border: '0.5px solid var(--color-border-tertiary)',
          borderRadius: 10, padding: '14px 16px',
        }}>
          <FileText size={16} color="#667eea" style={{ flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.title}</div>
            <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)', marginTop: 2 }}>
              {new Date(r.updated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            </div>
          </div>
          <button onClick={() => loadResume(r.id, r.title)} style={{
            fontSize: 13, color: '#667eea', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 500,
          }}>View</button>
          <button
            onClick={async () => {
              const res = await fetch(`/api/resumes/${r.id}`)
              if (res.ok) { const d = await res.json(); exportPDF(d.content, r.title, r.id) }
            }}
            disabled={pdfLoading === r.id}
            title="Download PDF"
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-secondary)', padding: 4, opacity: pdfLoading === r.id ? 0.4 : 1, display: 'flex', alignItems: 'center' }}
          >
            <Download size={14} />
          </button>
          <button onClick={() => deleteResume(r.id)} disabled={deleting === r.id} style={{
            background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-tertiary)', padding: 4,
            opacity: deleting === r.id ? 0.4 : 1,
          }}>
            <Trash2 size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}

type SectionScore = { name: string; score: number; feedback: string }
type BulletRewrite = { original: string; rewritten: string; reason: string }

type Analysis = {
  overallScore: number
  atsScore: number
  summary: string
  marketPosition: string
  targetAlignment?: string
  missingQualifications?: string[]
  optimizedSummary?: string
  infoNeeded?: string[]
  remaining?: number | null
  sections: SectionScore[]
  strengths: string[]
  criticalIssues: string[]
  bulletRewrites: BulletRewrite[]
  missingKeywords: string[]
  topPriorities: string[]
  interviewReadiness: string
  sarahUpgradeMessage?: string | null
  jdMatchScore?: number
  jdKeywordsFound?: string[]
  jdKeywordsMissing?: string[]
}

function ScoreCircle({ score, label }: { score: number; label: string }) {
  const color = score >= 80 ? '#10b981' : score >= 65 ? '#f59e0b' : score >= 50 ? '#f97316' : '#ef4444'
  const grade = score >= 80 ? 'Strong' : score >= 65 ? 'Good' : score >= 50 ? 'Fair' : 'Weak'
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{
        width: 88, height: 88, borderRadius: '50%', margin: '0 auto 8px',
        background: `conic-gradient(${color} ${score * 3.6}deg, #e5e7eb 0deg)`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <div style={{
          width: 70, height: 70, borderRadius: '50%',
          background: 'var(--color-background-secondary)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        }}>
          <span style={{ fontSize: 22, fontWeight: 700, color, lineHeight: 1 }}>{score}</span>
          <span style={{ fontSize: 9, color, fontWeight: 600, marginTop: 2 }}>{grade}</span>
        </div>
      </div>
      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', fontWeight: 500 }}>{label}</div>
    </div>
  )
}

function SectionBar({ section }: { section: SectionScore }) {
  const [open, setOpen] = useState(false)
  const color = section.score >= 80 ? '#10b981' : section.score >= 65 ? '#f59e0b' : section.score >= 50 ? '#f97316' : '#ef4444'
  return (
    <div style={{
      background: 'var(--color-background-secondary)',
      border: '0.5px solid var(--color-border-tertiary)',
      borderRadius: 10, overflow: 'hidden',
    }}>
      <button
        onClick={() => setOpen(!open)}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: 12,
          padding: '14px 16px', background: 'transparent', border: 'none',
          cursor: 'pointer', textAlign: 'left',
        }}
      >
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ fontSize: 13, fontWeight: 500 }}>{section.name}</span>
            <span style={{ fontSize: 13, fontWeight: 700, color }}>{section.score}/100</span>
          </div>
          <div style={{ height: 6, background: '#e5e7eb', borderRadius: 3, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${section.score}%`, background: color, borderRadius: 3, transition: 'width 0.6s ease' }} />
          </div>
        </div>
        {open ? <ChevronUp size={14} color="var(--color-text-tertiary)" /> : <ChevronDown size={14} color="var(--color-text-tertiary)" />}
      </button>
      {open && (
        <div style={{ padding: '0 16px 14px', fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.6, borderTop: '0.5px solid var(--color-border-tertiary)' }}>
          {section.feedback}
        </div>
      )}
    </div>
  )
}

function BulletCard({ bullet }: { bullet: BulletRewrite }) {
  return (
    <div style={{
      background: 'var(--color-background-secondary)',
      border: '0.5px solid var(--color-border-tertiary)',
      borderRadius: 10, padding: 16, display: 'flex', flexDirection: 'column', gap: 10,
    }}>
      <div>
        <div style={{ fontSize: 10, fontWeight: 600, color: '#ef4444', marginBottom: 5, letterSpacing: '0.05em' }}>BEFORE</div>
        <div style={{
          fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.6,
          background: '#fef2f2', borderRadius: 6, padding: '8px 12px',
          borderLeft: '3px solid #ef4444',
        }}>{bullet.original}</div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <ArrowRight size={14} color="var(--color-text-tertiary)" />
      </div>
      <div>
        <div style={{ fontSize: 10, fontWeight: 600, color: '#10b981', marginBottom: 5, letterSpacing: '0.05em' }}>AFTER</div>
        <div style={{
          fontSize: 13, color: 'var(--color-text-primary)', lineHeight: 1.6,
          background: '#ecfdf5', borderRadius: 6, padding: '8px 12px',
          borderLeft: '3px solid #10b981',
        }}>{bullet.rewritten}</div>
      </div>
      <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)', fontStyle: 'italic' }}>{bullet.reason}</div>
    </div>
  )
}

export default function ResumePage() {
  const [tab, setTab] = useState<'analyze' | 'saved'>('analyze')
  const [text, setText] = useState('')
  const [jobTitle, setJobTitle] = useState('')
  const [jobDesc, setJobDesc] = useState('')
  const [showJD, setShowJD] = useState(false)
  const [loading, setLoading] = useState(false)
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [error, setError] = useState('')
  const [paywall, setPaywall] = useState<{ reason: PaywallReason; source: string } | null>(null)
  const ent = useEntitlements()
  const [earnedResult, setEarnedResult] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [uploadedFilename, setUploadedFilename] = useState<string | null>(null)
  const [parseLoading, setParseLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  async function handleFile(file: File) {
    if (!file) return
    setParseLoading(true)
    setError('')
    try {
      const form = new FormData()
      form.append('file', file)
      const res = await fetch('/api/parse-resume', { method: 'POST', body: form })
      if (!res.ok) { setError('Failed to read file.'); return }
      const contentType = res.headers.get('content-type') ?? ''
      let data: { text: string; filename: string }
      if (contentType.includes('text/plain')) {
        const reader = res.body?.getReader()
        const decoder = new TextDecoder()
        let buffer = ''
        while (reader) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
        }
        const resultMarker = buffer.lastIndexOf('\n\nRESULT:')
        const errorMarker = buffer.lastIndexOf('\n\nERROR:')
        if (errorMarker !== -1 || resultMarker === -1) { setError('Failed to read file. Try pasting the text instead.'); return }
        data = JSON.parse(buffer.slice(resultMarker + 9))
      } else {
        data = await res.json()
      }
      setText(data.text)
      setUploadedFilename(data.filename)
      track('resume_uploaded', { source: 'resume_page' })
    } catch {
      setError('Failed to read file. Try pasting the text instead.')
    } finally {
      setParseLoading(false)
    }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }

  // Show the user's most recent analysis again after a refresh or when their free analysis is used up:
  // results they already earned never disappear.
  useEffect(() => {
    const supabase = createClient()
    const loadSaved = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data } = await supabase.from('tool_results').select('data').eq('user_id', user.id).eq('tool', 'resume').maybeSingle()
      const saved = data?.data as Analysis | undefined
      if (saved && typeof saved.overallScore === 'number' && Array.isArray(saved.sections)) {
        setAnalysis(prev => prev ?? saved)
        setEarnedResult(true)
        track('saved_result_reopened', { feature: 'resume_analysis' }, { dedupeKey: 'resume' })
      }
    }
    loadSaved().catch(() => {})
  }, [])

  // Onboarding can deep-link here to open the job description box.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('jd') === '1') setShowJD(true)
  }, [])

  async function analyze() {
    if (!text.trim()) return
    const gate = ent.status === 'ready' ? ent.data.features.resume_analysis : undefined
    if (gate && !gate.allowed) {
      setPaywall({ reason: (gate.reason ?? 'resume_analysis_limit_reached') as PaywallReason, source: 'resume_page' })
      return
    }
    setLoading(true)
    setError('')
    setEarnedResult(false)
    const hadPrevious = analysis !== null
    track('resume_analysis_started', { has_job_description: jobDesc.trim().length > 50 })
    if (jobDesc.trim().length > 50) track('job_description_added', { source: 'resume_page' }, { dedupeKey: 'jd_resume' })
    try {
      const res = await fetch('/api/resume-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resumeText: text, targetRole: jobTitle, jobDescription: jobDesc, requestId: crypto.randomUUID() }),
      })
      const pw = await readPaywall(res)
      if (pw) { setPaywall({ reason: pw.reason as PaywallReason, source: 'resume_page' }); return }
      if (res.status === 400) {
        const body = await res.json().catch(() => ({}))
        setError(typeof body.message === 'string' ? body.message : 'Please check your resume and try again.')
        return
      }
      if (!res.ok) throw new Error()

      const data = await readStream(res) as unknown as Analysis
      posthog.capture('resume_analyzed', { score: data.overallScore })
      track('resume_analysis_completed', { feature: 'resume_analysis' })
      if (hadPrevious && !earnedResult) track('resume_reanalyzed', { feature: 'resume_analysis' })
      track('first_value_received', { feature: 'resume_analysis' }, { dedupeKey: 'first_value' })
      setAnalysis(data)
      ent.refresh()
    } catch (err) {
      if (err instanceof PaywallError) { setPaywall({ reason: err.reason as PaywallReason, source: 'resume_page' }); return }
      console.error('[resume-analyze] caught:', err)
      const msg = err instanceof Error ? err.message : ''
      setError(msg.includes('not been charged') ? msg : 'Analysis failed. You have not been charged — please try again.')
    } finally {
      setLoading(false)
    }
  }

  const inputStyle = {
    width: '100%', padding: '10px 14px', fontSize: 14,
    background: 'var(--color-background-secondary)',
    border: '0.5px solid var(--color-border-tertiary)',
    borderRadius: 8, color: 'var(--color-text-primary)', outline: 'none',
    boxSizing: 'border-box' as const,
  }

  return (
    <div>
      {paywall && (
        <Paywall reason={paywall.reason} source={paywall.source} returnPath="/resume" onClose={() => setPaywall(null)}
          context={{ remaining: 0, trialDays: ent.status === 'ready' ? ent.data.trialDays : 0 }} />
      )}
      <ClientPageHeader title="Resume" description="Analyze, coach, and save your resumes" />
    <div style={{ maxWidth: 820, margin: '0 auto', padding: '32px 24px 80px' }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>Resume</h1>
        <p style={{ color: 'var(--color-text-secondary)', marginTop: 8, fontSize: 14 }}>
          Feedback on your resume, an estimated ATS score, rewritten example bullets, and a prioritized action plan. Your first analysis is free.
        </p>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 28, background: 'var(--color-background-secondary)', borderRadius: 10, padding: 4, width: 'fit-content' }}>
        {(['analyze', 'saved'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: '7px 18px', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600,
            background: tab === t ? 'var(--color-background-primary)' : 'transparent',
            color: tab === t ? 'var(--color-text-primary)' : 'var(--color-text-tertiary)',
            boxShadow: tab === t ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
            transition: 'all 0.15s',
          }}>
            {t === 'analyze' ? 'Analyze' : 'My Resumes'}
          </button>
        ))}
      </div>

      {tab === 'saved' && <SavedResumes />}
      {tab === 'analyze' && <>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 24 }}>
        <div>
          <label style={{ fontSize: 13, fontWeight: 500, display: 'block', marginBottom: 6 }}>Target Role <span style={{ color: 'var(--color-text-tertiary)', fontWeight: 400 }}>(optional but recommended)</span></label>
          <input
            value={jobTitle}
            onChange={e => setJobTitle(e.target.value)}
            placeholder="e.g. Senior Product Manager at a Series B startup"
            style={inputStyle}
          />
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <label style={{ fontSize: 13, fontWeight: 500 }}>Job Description <span style={{ color: 'var(--color-text-tertiary)', fontWeight: 400 }}>(for ATS keyword matching)</span></label>
            <button
              onClick={() => setShowJD(!showJD)}
              style={{ fontSize: 12, color: '#4A90D9', background: 'none', border: 'none', cursor: 'pointer' }}
            >
              {showJD ? 'Hide' : '+ Add job description'}
            </button>
          </div>
          {showJD && (
            <textarea
              value={jobDesc}
              onChange={e => setJobDesc(e.target.value)}
              placeholder="Paste the job description here to get keyword gap analysis and targeted feedback..."
              rows={6}
              style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.6 }}
            />
          )}
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <label style={{ fontSize: 13, fontWeight: 500 }}>Your Resume *</label>
            {uploadedFilename && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#059669' }}>
                <FileText size={12} />
                {uploadedFilename}
                <button onClick={() => { setText(''); setUploadedFilename(null) }} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'var(--color-text-tertiary)', display: 'flex' }}>
                  <X size={12} />
                </button>
              </div>
            )}
          </div>
          <input ref={fileInputRef} type="file" accept=".pdf,.docx" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = '' }} />
          <div
            onDragOver={e => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            style={{
              position: 'relative',
              border: dragOver ? '1.5px dashed #667eea' : '0.5px solid var(--color-border-tertiary)',
              borderRadius: 8,
              background: dragOver ? 'rgba(102,126,234,0.04)' : 'var(--color-background-secondary)',
              transition: 'border-color 0.15s, background 0.15s',
            }}
          >
            <textarea
              value={text}
              onChange={e => { setText(e.target.value); setUploadedFilename(null) }}
              placeholder="Paste your resume text here, or drag & drop a PDF / DOCX file…"
              rows={14}
              style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.6, fontFamily: 'monospace', fontSize: 13, border: 'none', background: 'transparent', borderRadius: 8 }}
            />
            {!text && !parseLoading && (
              <button
                onClick={() => fileInputRef.current?.click()}
                style={{
                  position: 'absolute', bottom: 12, right: 12,
                  display: 'flex', alignItems: 'center', gap: 6,
                  fontSize: 12, color: '#667eea', background: 'rgba(102,126,234,0.08)',
                  border: '1px solid rgba(102,126,234,0.2)', borderRadius: 6,
                  padding: '5px 10px', cursor: 'pointer', fontWeight: 500,
                }}
              >
                <Upload size={11} /> Upload PDF or DOCX
              </button>
            )}
            {parseLoading && (
              <div style={{
                position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: 'rgba(255,255,255,0.8)', borderRadius: 8, fontSize: 13, color: 'var(--color-text-secondary)',
              }}>
                Reading file…
              </div>
            )}
          </div>
        </div>

        {error && (
          <div style={{ fontSize: 13, color: '#ef4444', background: '#fef2f2', padding: '10px 14px', borderRadius: 8 }}>
            {error}
          </div>
        )}

        <button
          onClick={analyze}
          disabled={!text.trim() || loading}
          style={{
            background: '#141414', color: '#fff', border: 'none',
            borderRadius: 8, padding: '13px 24px', fontSize: 14, fontWeight: 600,
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
            opacity: !text.trim() || loading ? 0.5 : 1, alignSelf: 'flex-start',
          }}
        >
          <Sparkles size={15} />
          {loading ? 'Analyzing your resume…' : 'Analyze Resume'}
        </button>

        {loading && (
          <div style={{
            background: 'var(--color-background-secondary)',
            border: '0.5px solid var(--color-border-tertiary)',
            borderRadius: 12, padding: '24px 28px',
          }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 16 }}>Sarah is reviewing your resume…</div>
            {[
              'Reading your work history and impact statements',
              'Scoring ATS compatibility and keyword coverage',
              'Identifying your strongest and weakest sections',
              'Rewriting your weakest bullets with stronger alternatives',
              'Building your personalized action plan',
            ].map((step, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, fontSize: 13, color: 'var(--color-text-secondary)' }}>
                <div style={{
                  width: 18, height: 18, borderRadius: '50%', flexShrink: 0,
                  background: 'linear-gradient(135deg, #667eea, #764ba2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <Sparkles size={9} color="#fff" />
                </div>
                {step}
              </div>
            ))}
            <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)', marginTop: 16 }}>This takes about 20 seconds — worth the wait.</div>
          </div>
        )}
      </div>

      {analysis && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>

          {/* Scores */}
          <div style={{
            background: 'var(--color-background-secondary)',
            border: '0.5px solid var(--color-border-tertiary)',
            borderRadius: 14, padding: 28,
          }}>
            <div style={{ display: 'flex', gap: 32, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 24 }}>
              <ScoreCircle score={analysis.overallScore} label="Overall Score" />
              <ScoreCircle score={analysis.atsScore} label="ATS Score" />
              {analysis.jdMatchScore !== undefined && (
                <ScoreCircle score={analysis.jdMatchScore} label="JD Match" />
              )}
            </div>
            <p style={{ fontSize: 11, color: 'var(--color-text-tertiary)', textAlign: 'center', margin: '-8px 0 14px' }}>
              {earnedResult ? 'Your most recent analysis. ' : ''}Scores are AI estimates of resume quality, not a guarantee about interviews, hiring decisions, or any specific ATS.
            </p>
            <p style={{ fontSize: 14, lineHeight: 1.8, margin: '0 0 12px', textAlign: 'center' }}>{analysis.summary}</p>
            <div style={{
              background: '#f0f9ff', border: '0.5px solid #bae6fd',
              borderRadius: 8, padding: '10px 16px',
              fontSize: 13, color: '#0369a1', textAlign: 'center',
            }}>
              {analysis.marketPosition}
            </div>
          </div>

          {/* Top 3 Priorities */}
          <div>
            <h2 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 14px', display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ background: '#141414', color: '#fff', borderRadius: 6, padding: '2px 8px', fontSize: 12 }}>ACTION PLAN</span>
              Top 3 Priorities
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {analysis.topPriorities.map((p, i) => (
                <div key={i} style={{
                  display: 'flex', gap: 12, alignItems: 'flex-start',
                  background: 'var(--color-background-secondary)',
                  border: '0.5px solid var(--color-border-tertiary)',
                  borderRadius: 10, padding: 14,
                }}>
                  <div style={{
                    width: 24, height: 24, borderRadius: '50%',
                    background: '#141414', color: '#fff',
                    fontSize: 12, fontWeight: 700,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    flexShrink: 0,
                  }}>{i + 1}</div>
                  <span style={{ fontSize: 13, lineHeight: 1.6 }}>{p}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Critical Issues + Strengths */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))', gap: 16 }}>
            <div style={{
              background: '#fef2f2', border: '0.5px solid #fecaca',
              borderRadius: 12, padding: 20,
            }}>
              <h3 style={{ fontSize: 13, fontWeight: 700, margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 6, color: '#dc2626' }}>
                <AlertCircle size={14} /> Critical Issues
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {analysis.criticalIssues.map((issue, i) => (
                  <div key={i} style={{ fontSize: 13, color: '#7f1d1d', lineHeight: 1.6, paddingLeft: 12, borderLeft: '2px solid #ef4444' }}>
                    {issue}
                  </div>
                ))}
              </div>
            </div>
            <div style={{
              background: '#ecfdf5', border: '0.5px solid #a7f3d0',
              borderRadius: 12, padding: 20,
            }}>
              <h3 style={{ fontSize: 13, fontWeight: 700, margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 6, color: '#059669' }}>
                <CheckCircle size={14} /> What’s Working
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {analysis.strengths.map((s, i) => (
                  <div key={i} style={{ fontSize: 13, color: '#064e3b', lineHeight: 1.6, paddingLeft: 12, borderLeft: '2px solid #10b981' }}>
                    {s}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Section Scores */}
          <div>
            <h2 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 14px' }}>Section-by-Section Breakdown</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {analysis.sections.map((section, i) => (
                <SectionBar key={i} section={section} />
              ))}
            </div>
          </div>

          {/* Bullet Rewrites */}
          {analysis.bulletRewrites && analysis.bulletRewrites.length > 0 && (
            <div>
              <h2 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 6px' }}>Bullet Point Rewrites</h2>
              <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '0 0 14px' }}>
                Copy these directly. Quantified, action-led bullets get 40% more recruiter callbacks.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {analysis.bulletRewrites.map((bullet, i) => (
                  <BulletCard key={i} bullet={bullet} />
                ))}
              </div>
            </div>
          )}

          {/* JD Keyword Match */}
          {analysis.jdMatchScore !== undefined && (
            <div style={{
              background: 'var(--color-background-secondary)',
              border: '0.5px solid var(--color-border-tertiary)',
              borderRadius: 12, padding: 20,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <h2 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Job Description Match</h2>
                <span style={{
                  fontSize: 13, fontWeight: 700, padding: '4px 12px', borderRadius: 20,
                  background: analysis.jdMatchScore >= 70 ? '#d1fae5' : analysis.jdMatchScore >= 50 ? '#fef3c7' : '#fee2e2',
                  color: analysis.jdMatchScore >= 70 ? '#065f46' : analysis.jdMatchScore >= 50 ? '#92400e' : '#991b1b',
                }}>{analysis.jdMatchScore}% match</span>
              </div>
              {analysis.jdKeywordsFound && analysis.jdKeywordsFound.length > 0 && (
                <div style={{ marginBottom: 14 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#059669', marginBottom: 8 }}>✓ KEYWORDS YOU HAVE</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {analysis.jdKeywordsFound.map((kw, i) => (
                      <span key={i} style={{
                        background: '#d1fae5', color: '#065f46',
                        border: '0.5px solid #a7f3d0',
                        borderRadius: 6, padding: '5px 12px', fontSize: 13, fontWeight: 500,
                      }}>{kw}</span>
                    ))}
                  </div>
                </div>
              )}
              {analysis.jdKeywordsMissing && analysis.jdKeywordsMissing.length > 0 && (
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#dc2626', marginBottom: 8 }}>✗ KEYWORDS YOU'RE MISSING</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {analysis.jdKeywordsMissing.map((kw, i) => (
                      <span key={i} style={{
                        background: '#fee2e2', color: '#991b1b',
                        border: '0.5px solid #fecaca',
                        borderRadius: 6, padding: '5px 12px', fontSize: 13, fontWeight: 500,
                      }}>{kw}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Missing Keywords */}
          {analysis.missingKeywords && analysis.missingKeywords.length > 0 && (
            <div style={{
              background: 'var(--color-background-secondary)',
              border: '0.5px solid var(--color-border-tertiary)',
              borderRadius: 12, padding: 20,
            }}>
              <h2 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 6px' }}>Missing Keywords</h2>
              <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '0 0 14px' }}>
                Add these naturally into your experience bullets and skills section to pass ATS filters.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {analysis.missingKeywords.map((kw, i) => (
                  <span key={i} style={{
                    background: '#fff7ed', color: '#c2410c',
                    border: '0.5px solid #fed7aa',
                    borderRadius: 6, padding: '5px 12px', fontSize: 13, fontWeight: 500,
                  }}>{kw}</span>
                ))}
              </div>
            </div>
          )}

          {/* Interview Readiness */}
          <div style={{
            background: '#141414', color: '#fff',
            borderRadius: 12, padding: '20px 24px',
            display: 'flex', alignItems: 'center', gap: 16,
          }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 11, opacity: 0.5, marginBottom: 4, letterSpacing: '0.06em' }}>INTERVIEW READINESS</div>
              <div style={{ fontSize: 14, lineHeight: 1.6 }}>{analysis.interviewReadiness}</div>
            </div>
          </div>

          {/* Target-role fit, gaps, optimized summary preview, and details worth adding */}
          {(analysis.targetAlignment || analysis.optimizedSummary || (analysis.missingQualifications?.length ?? 0) > 0 || (analysis.infoNeeded?.length ?? 0) > 0) && (
            <div style={{ background: 'var(--color-background-secondary)', border: '0.5px solid var(--color-border-tertiary)', borderRadius: 14, padding: 24, display: 'flex', flexDirection: 'column', gap: 18 }}>
              {analysis.targetAlignment && (
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.04em', color: 'var(--color-text-tertiary)', marginBottom: 6 }}>FIT FOR YOUR TARGET ROLE</div>
                  <div style={{ fontSize: 14, lineHeight: 1.6 }}>{analysis.targetAlignment}</div>
                </div>
              )}
              {(analysis.missingQualifications?.length ?? 0) > 0 && (
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.04em', color: 'var(--color-text-tertiary)', marginBottom: 6 }}>QUALIFICATIONS TO ADDRESS</div>
                  {analysis.missingQualifications!.map((q, i) => <div key={i} style={{ fontSize: 14, lineHeight: 1.6, marginBottom: 4 }}>• {q}</div>)}
                </div>
              )}
              {analysis.optimizedSummary && (
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.04em', color: 'var(--color-text-tertiary)', marginBottom: 6 }}>PREVIEW: REWRITTEN SUMMARY</div>
                  <div style={{ fontSize: 14, lineHeight: 1.7, fontStyle: 'italic' }}>{analysis.optimizedSummary}</div>
                  <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginTop: 6 }}>Built only from what is on your resume. Check every detail before you use it.</div>
                </div>
              )}
              {(analysis.infoNeeded?.length ?? 0) > 0 && (
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.04em', color: 'var(--color-text-tertiary)', marginBottom: 6 }}>DETAILS ONLY YOU CAN ADD</div>
                  {analysis.infoNeeded!.map((q, i) => <div key={i} style={{ fontSize: 14, lineHeight: 1.6, marginBottom: 4 }}>• {q}</div>)}
                </div>
              )}
            </div>
          )}

          {/* Sarah hand-off for Pro users */}
          {ent.status === 'ready' && ent.data.isPro && (
            <a
              href="/recruiter"
              onClick={(e) => {
                e.preventDefault()
                try { localStorage.setItem('sarah_handoff', JSON.stringify({ priorities: analysis.topPriorities, issues: analysis.criticalIssues, score: analysis.overallScore })) } catch {}
                window.location.href = '/recruiter'
              }}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                background: 'linear-gradient(135deg, rgba(102,126,234,0.12) 0%, rgba(118,75,162,0.12) 100%)',
                border: '1px solid rgba(102,126,234,0.3)',
                borderRadius: 16, padding: '20px 24px', textDecoration: 'none', color: 'inherit',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{
                  width: 40, height: 40, borderRadius: '50%',
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}>
                  <span style={{ fontSize: 18 }}>✦</span>
                </div>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 2 }}>Fix this with Sarah</div>
                  <div style={{ fontSize: 13, opacity: 0.65 }}>Sarah will walk you through every issue and rewrite your resume line by line</div>
                </div>
              </div>
              <ArrowRight size={18} style={{ opacity: 0.5, flexShrink: 0 }} />
            </a>
          )}

          {/* Sarah upgrade prompt for free users */}
          {ent.status === 'ready' && !ent.data.isPro && (
            <div style={{
              background: 'linear-gradient(135deg, rgba(102,126,234,0.1) 0%, rgba(118,75,162,0.1) 100%)',
              border: '1px solid rgba(102,126,234,0.3)',
              borderRadius: 16, padding: '28px 24px',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <div style={{
                  width: 32, height: 32, borderRadius: '50%',
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}>
                  <span style={{ fontSize: 14 }}>✦</span>
                </div>
                <div style={{ fontSize: 15, fontWeight: 700 }}>Sarah has more to say</div>
              </div>
              <p style={{ fontSize: 14, lineHeight: 1.75, marginBottom: 20, opacity: 0.8 }}>
                {analysis.sarahUpgradeMessage || "I've identified the biggest improvements for your resume. I can also rewrite the entire document around your target role and prepare a downloadable version with Pro."}
              </p>
              <button
                onClick={() => { track('premium_feature_clicked', { feature: 'resume_rewrite', source: 'resume_result' }); setPaywall({ reason: 'resume_rewrite_locked', source: 'resume_result' }) }}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 44,
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  color: '#fff', border: 'none', cursor: 'pointer',
                  borderRadius: 10, padding: '12px 24px',
                  fontSize: 14, fontWeight: 600,
                }}
              >
                Unlock my full resume — $20/month
              </button>
            </div>
          )}
        </div>
      )}
    </>}
    </div>
    </div>
  )
}
