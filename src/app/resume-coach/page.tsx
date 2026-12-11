'use client'
import { useState, useRef, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { Send, Briefcase, Paperclip, X, FileText, ChevronDown, ChevronUp, ArrowRight, CheckCircle, AlertCircle, Zap } from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'

type Message = { role: 'user' | 'assistant'; content: string }

async function readStream(res: Response): Promise<Record<string, unknown>> {
  const reader = res.body?.getReader()
  if (!reader) return {}
  const decoder = new TextDecoder()
  let buffer = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
  }
  const marker = buffer.lastIndexOf('\n\nRESULT:')
  if (marker === -1) return {}
  try { return JSON.parse(buffer.slice(marker + 9)) } catch { return {} }
}

type AnalysisResult = {
  overallScore: number
  atsScore: number
  summary: string
  marketPosition: string
  sections: { name: string; score: number; feedback: string }[]
  strengths: string[]
  criticalIssues: string[]
  bulletRewrites: { original: string; rewritten: string; reason: string }[]
  missingKeywords: string[]
  topPriorities: string[]
  interviewReadiness: string
  sarahUpgradeMessage?: string | null
}

function renderContent(text: string) {
  return text
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br />')
}

function ScoreRing({ score, size = 72 }: { score: number; size?: number }) {
  const r = (size / 2) - 6
  const circ = 2 * Math.PI * r
  const dash = (score / 100) * circ
  const color = score >= 75 ? '#10b981' : score >= 50 ? '#f59e0b' : '#ef4444'
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={5} />
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={5}
        strokeDasharray={`${dash} ${circ - dash}`} strokeLinecap="round"
        transform={`rotate(-90 ${size/2} ${size/2})`} />
      <text x={size/2} y={size/2 + 5} textAnchor="middle" fill={color} fontSize={size * 0.22} fontWeight={700}>{score}</text>
    </svg>
  )
}

function SectionBar({ score }: { score: number }) {
  const color = score >= 75 ? '#10b981' : score >= 50 ? '#f59e0b' : '#ef4444'
  return (
    <div style={{ height: 4, background: 'rgba(255,255,255,0.08)', borderRadius: 2, overflow: 'hidden', flex: 1 }}>
      <div style={{ width: `${score}%`, height: '100%', background: color, borderRadius: 2, transition: 'width 0.6s ease' }} />
    </div>
  )
}

function ResumeCoachInner() {
  const [authStatus, setAuthStatus] = useState<'loading' | 'guest' | 'free' | 'pro'>('loading')
  const [step, setStep] = useState<'upload' | 'analyzing' | 'report' | 'chat'>('upload')
  const [resumeText, setResumeText] = useState<string | null>(null)
  const [resumeFilename, setResumeFilename] = useState<string | null>(null)
  const [targetRole, setTargetRole] = useState('')
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [expandedSections, setExpandedSections] = useState<Record<number, boolean>>({})
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const searchParams = useSearchParams()

  useEffect(() => {
    const handoff = searchParams.get('handoff')
    if (handoff) {
      try {
        const { priorities, issues, score } = JSON.parse(decodeURIComponent(handoff))
        setStep('report')
        setMessages([{
          role: 'assistant',
          content: `I've seen your resume analysis — overall score of ${score}. Here's what I want to focus on with you:\n\n**Top priorities:**\n${priorities.map((p: string) => `• ${p}`).join('\n')}\n\n**Critical issues:**\n${issues.map((i: string) => `• ${i}`).join('\n')}\n\nWhere would you like to start? I can rewrite specific bullets, overhaul your summary, or help you tailor everything to a specific job description.`,
        }])
      } catch { /* ignore bad handoff */ }
    }
  }, [searchParams])

  useEffect(() => {
    fetch('/api/subscription-status')
      .then(r => r.json())
      .then(d => {
        if (d.error === 'Unauthorized' || !d.userId) { setAuthStatus('guest'); return }
        setAuthStatus(d.subscribed ? 'pro' : 'free')
      })
      .catch(() => setAuthStatus('guest'))
  }, [])

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadError(null)
    setStep('analyzing')

    try {
      const form = new FormData()
      form.append('file', file)
      const parseRes = await fetch('/api/parse-resume', { method: 'POST', body: form })
      if (!parseRes.ok) { setUploadError('Failed to read file.'); setStep('upload'); return }
      const parseContentType = parseRes.headers.get('content-type') ?? ''
      let parseData: { text: string; filename: string }
      if (parseContentType.includes('text/plain')) {
        const reader = parseRes.body?.getReader()
        const decoder = new TextDecoder()
        let buffer = ''
        while (reader) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
        }
        const resultMarker = buffer.lastIndexOf('\n\nRESULT:')
        const errorMarker = buffer.lastIndexOf('\n\nERROR:')
        if (errorMarker !== -1 || resultMarker === -1) { setUploadError('Failed to read file. Try pasting the text instead.'); setStep('upload'); return }
        parseData = JSON.parse(buffer.slice(resultMarker + 9))
      } else {
        parseData = await parseRes.json()
      }

      setResumeText(parseData.text)
      setResumeFilename(parseData.filename)

      const analyzeRes = await fetch('/api/resume-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resumeText: parseData.text, targetRole: targetRole || undefined }),
      })
      if (analyzeRes.status === 429) { setAuthStatus('free'); setStep('upload'); return }
      if (!analyzeRes.ok) { setUploadError('Analysis failed.'); setStep('upload'); return }

      const reader = analyzeRes.body?.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      while (reader) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
      }
      const resultMarker = buffer.lastIndexOf('\n\nRESULT:')
      const errorMarker = buffer.lastIndexOf('\n\nERROR:')
      if (errorMarker !== -1 || resultMarker === -1) { setUploadError('Analysis failed.'); setStep('upload'); return }
      const analyzeData = JSON.parse(buffer.slice(resultMarker + 9))

      setAnalysis(analyzeData)
      setMessages([{
        role: 'assistant',
        content: `I've finished reviewing your resume. The full analysis is above. Ask me anything — I can rewrite your summary, tailor bullets for a specific job, or help you work through any of the issues I flagged.`,
      }])
      setStep('report')
    } catch {
      setUploadError('Something went wrong. Please try again.')
      setStep('upload')
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  async function sendChat() {
    const content = input.trim()
    if (!content || chatLoading) return
    const resumeSystemNote = resumeText
      ? `The user has uploaded their resume:\n---\n${resumeText}\n---\nFocus all feedback on the actual content of this resume. Be specific — quote lines that are weak and rewrite them.`
      : ''
    const userMsg: Message = { role: 'user', content }
    const newMessages = [...messages, userMsg]
    setMessages(newMessages)
    setInput('')
    setChatLoading(true)
    if (textareaRef.current) textareaRef.current.style.height = 'auto'
    try {
      const res = await fetch('/api/recruiter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newMessages, contextNote: resumeSystemNote }),
      })
      if (!res.ok) throw new Error('API error')
      const data = await readStream(res)
      const reply = (data.content as string | undefined)?.replace(/\[ASSESSMENT_COMPLETE\][\s\S]*?\[\/ASSESSMENT_COMPLETE\]/, '').trim() ?? 'Something went wrong.'
      setMessages(prev => [...prev, { role: 'assistant', content: reply }])
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: 'Something went wrong. Please try again.' }])
    } finally {
      setChatLoading(false)
    }
  }

  const s = { minHeight: '100vh', background: '#0f172a', display: 'flex', flexDirection: 'column' as const }

  const header = (
    <div style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', padding: '16px 24px', display: 'flex', flexDirection: 'column' as const, alignItems: 'center', gap: 10 }}>
      <Link href="/" style={{ textDecoration: 'none' }}>
        <Image src="/logo-light.svg" alt="Hayven" width={110} height={30} style={{ objectFit: 'contain' }} />
      </Link>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ width: 22, height: 22, borderRadius: '50%', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <FileText size={11} color="#fff" />
        </div>
        <h1 style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', margin: 0, fontWeight: 400 }}>Sarah · Resume Analyzer</h1>
      </div>
    </div>
  )

  if (authStatus === 'loading') {
    return <div style={s}>{header}<div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div style={{ color: 'rgba(255,255,255,0.3)', fontSize: 14 }}>Loading…</div></div></div>
  }

  if (authStatus === 'guest') {
    return (
      <div style={s}>
        {header}
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 16px' }}>
          <div style={{ maxWidth: 420, textAlign: 'center' }}>
            <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
              <FileText size={24} color="#fff" />
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#fff', marginBottom: 10 }}>Sign in to analyze your resume</div>
            <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.5)', marginBottom: 28, lineHeight: 1.6 }}>Get a full ATS score, bullet rewrites, and personalized coaching from Sarah — Pro plan required.</div>
            <Link href="/login" style={{ display: 'inline-block', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: '#fff', padding: '12px 28px', borderRadius: 10, fontSize: 15, fontWeight: 700, textDecoration: 'none' }}>Sign In</Link>
          </div>
        </div>
      </div>
    )
  }

  if (authStatus === 'free') {
    return (
      <div style={s}>
        {header}
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 16px' }}>
          <div style={{ maxWidth: 460, textAlign: 'center' }}>
            <div style={{ fontSize: 36, marginBottom: 16 }}>⭐</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#fff', marginBottom: 10 }}>Pro plan required</div>
            <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.5)', marginBottom: 8, lineHeight: 1.6 }}>The Resume Analyzer is a Pro feature. Upload your resume and get:</div>
            <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 28px', textAlign: 'left', display: 'inline-block' }}>
              {['ATS compatibility score', 'Section-by-section breakdown', 'Bullet point rewrites with examples', 'Missing keywords for your target role', 'Personalized coaching from Sarah'].map(f => (
                <li key={f} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'rgba(255,255,255,0.65)', marginBottom: 8 }}>
                  <CheckCircle size={14} color="#10b981" /> {f}
                </li>
              ))}
            </ul>
            <Link href="/upgrade" style={{ display: 'inline-block', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: '#fff', padding: '12px 28px', borderRadius: 10, fontSize: 15, fontWeight: 700, textDecoration: 'none' }}>Upgrade to Pro — $20/mo</Link>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)', marginTop: 10 }}>Cancel anytime · No contracts</div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={s}>
      {header}

      <div style={{ flex: 1, overflowY: 'auto', maxWidth: 760, width: '100%', margin: '0 auto', padding: '24px 16px 48px' }}>

        {/* Upload step */}
        {(step === 'upload' || step === 'analyzing') && (
          <div>
            <div style={{ textAlign: 'center', marginBottom: 32 }}>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#fff', marginBottom: 8 }}>Resume Analyzer</div>
              <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.45)' }}>Upload your resume and get a full ATS score, section breakdown, bullet rewrites, and coaching from Sarah.</div>
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: 6 }}>Target Role (optional)</label>
              <input
                value={targetRole}
                onChange={e => setTargetRole(e.target.value)}
                placeholder="e.g. Senior Product Manager, Software Engineer"
                style={{ width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10, padding: '12px 14px', fontSize: 14, color: '#fff', outline: 'none' }}
              />
            </div>

            <input ref={fileInputRef} type="file" accept=".pdf,.docx" style={{ display: 'none' }} onChange={handleFileUpload} />
            <button
              onClick={() => step === 'upload' && fileInputRef.current?.click()}
              disabled={step === 'analyzing'}
              style={{
                width: '100%', padding: '32px 20px', borderRadius: 14,
                border: '2px dashed rgba(102,126,234,0.4)',
                background: step === 'analyzing' ? 'rgba(102,126,234,0.1)' : 'rgba(102,126,234,0.06)',
                color: 'rgba(255,255,255,0.7)', cursor: step === 'analyzing' ? 'default' : 'pointer',
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
              }}
            >
              {step === 'analyzing' ? (
                <>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'linear-gradient(135deg, #667eea, #764ba2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Zap size={18} color="#fff" />
                  </div>
                  <span style={{ fontSize: 15, fontWeight: 600 }}>Analyzing your resume…</span>
                  <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)' }}>This takes about 15–20 seconds</span>
                </>
              ) : (
                <>
                  <Paperclip size={24} color="#667eea" />
                  <span style={{ fontSize: 15, fontWeight: 600 }}>Upload your resume</span>
                  <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)' }}>PDF or DOCX · Google Docs: File → Download → PDF</span>
                </>
              )}
            </button>

            {uploadError && <div style={{ fontSize: 13, color: '#fca5a5', marginTop: 10, textAlign: 'center' }}>{uploadError}</div>}
          </div>
        )}

        {/* Report */}
        {step === 'report' && analysis && (
          <div>
            {/* Scores */}
            <div style={{ display: 'flex', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 160, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: '20px', display: 'flex', alignItems: 'center', gap: 16 }}>
                <ScoreRing score={analysis.overallScore} />
                <div>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 2 }}>Overall Score</div>
                  <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)' }}>{analysis.overallScore >= 75 ? 'Strong' : analysis.overallScore >= 50 ? 'Needs work' : 'Significant gaps'}</div>
                </div>
              </div>
              <div style={{ flex: 1, minWidth: 160, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: '20px', display: 'flex', alignItems: 'center', gap: 16 }}>
                <ScoreRing score={analysis.atsScore} />
                <div>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 2 }}>ATS Score</div>
                  <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)' }}>{analysis.atsScore >= 75 ? 'Will pass screening' : analysis.atsScore >= 50 ? 'May get filtered' : 'Likely filtered out'}</div>
                </div>
              </div>
            </div>

            {/* Summary */}
            <div style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 20, marginBottom: 16 }}>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>Sarah's Assessment</div>
              <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.75)', lineHeight: 1.65, margin: '0 0 10px' }}>{analysis.summary}</p>
              <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)', lineHeight: 1.6, margin: 0, fontStyle: 'italic' }}>{analysis.marketPosition}</p>
            </div>

            {/* Sections */}
            <div style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 20, marginBottom: 16 }}>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 14 }}>Section Breakdown</div>
              {analysis.sections.map((sec, i) => (
                <div key={i} style={{ marginBottom: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4, cursor: 'pointer' }} onClick={() => setExpandedSections(p => ({ ...p, [i]: !p[i] }))}>
                    <span style={{ fontSize: 13, color: '#fff', flex: 1, fontWeight: 500 }}>{sec.name}</span>
                    <SectionBar score={sec.score} />
                    <span style={{ fontSize: 12, color: sec.score >= 75 ? '#10b981' : sec.score >= 50 ? '#f59e0b' : '#ef4444', minWidth: 28, textAlign: 'right', fontWeight: 600 }}>{sec.score}</span>
                    {expandedSections[i] ? <ChevronUp size={13} color="rgba(255,255,255,0.3)" /> : <ChevronDown size={13} color="rgba(255,255,255,0.3)" />}
                  </div>
                  {expandedSections[i] && <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', lineHeight: 1.6, paddingLeft: 0, marginTop: 4 }}>{sec.feedback}</div>}
                </div>
              ))}
            </div>

            {/* Critical Issues + Strengths */}
            <div style={{ display: 'flex', gap: 16, marginBottom: 16, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 220, background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 14, padding: 20 }}>
                <div style={{ fontSize: 12, color: '#fca5a5', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>Critical Issues</div>
                {analysis.criticalIssues.map((issue, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                    <AlertCircle size={14} color="#ef4444" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.65)', lineHeight: 1.5 }}>{issue}</span>
                  </div>
                ))}
              </div>
              <div style={{ flex: 1, minWidth: 220, background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 14, padding: 20 }}>
                <div style={{ fontSize: 12, color: '#6ee7b7', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>Strengths</div>
                {analysis.strengths.map((s, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                    <CheckCircle size={14} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.65)', lineHeight: 1.5 }}>{s}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Bullet Rewrites */}
            <div style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 20, marginBottom: 16 }}>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 14 }}>Bullet Rewrites</div>
              {analysis.bulletRewrites.map((b, i) => (
                <div key={i} style={{ marginBottom: 20, paddingBottom: 20, borderBottom: i < analysis.bulletRewrites.length - 1 ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Original</div>
                  <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', lineHeight: 1.5, marginBottom: 10, fontStyle: 'italic' }}>{b.original}</div>
                  <div style={{ fontSize: 12, color: '#6ee7b7', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Rewritten</div>
                  <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.8)', lineHeight: 1.5, marginBottom: 8 }}>{b.rewritten}</div>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)', lineHeight: 1.5 }}>{b.reason}</div>
                </div>
              ))}
            </div>

            {/* Missing Keywords + Top Priorities */}
            <div style={{ display: 'flex', gap: 16, marginBottom: 16, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 200, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 20 }}>
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>Missing Keywords</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {analysis.missingKeywords.map((kw, i) => (
                    <span key={i} style={{ fontSize: 12, background: 'rgba(102,126,234,0.15)', border: '1px solid rgba(102,126,234,0.3)', borderRadius: 20, padding: '3px 10px', color: '#a5b4fc' }}>{kw}</span>
                  ))}
                </div>
              </div>
              <div style={{ flex: 1, minWidth: 200, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 20 }}>
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>Top Priorities</div>
                {analysis.topPriorities.map((p, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: '#667eea', minWidth: 16 }}>{i + 1}.</span>
                    <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.65)', lineHeight: 1.5 }}>{p}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Interview readiness */}
            <div style={{ background: 'rgba(102,126,234,0.1)', border: '1px solid rgba(102,126,234,0.25)', borderRadius: 14, padding: '14px 20px', marginBottom: 24, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <Zap size={16} color="#a5b4fc" style={{ flexShrink: 0, marginTop: 1 }} />
              <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.65)', lineHeight: 1.5 }}><strong style={{ color: '#a5b4fc' }}>Interview Readiness:</strong> {analysis.interviewReadiness}</span>
            </div>

            {/* Restart */}
            <button
              onClick={() => { setStep('upload'); setAnalysis(null); setResumeText(null); setResumeFilename(null); setMessages([]) }}
              style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 8, padding: '8px 16px', fontSize: 13, color: 'rgba(255,255,255,0.4)', cursor: 'pointer', marginBottom: 32 }}
            >
              <ArrowRight size={13} style={{ transform: 'rotate(180deg)' }} /> Analyze a different resume
            </button>

            {/* Chat with Sarah */}
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
                <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Briefcase size={13} color="#fff" />
                </div>
                <span style={{ fontSize: 14, fontWeight: 600, color: '#fff' }}>Ask Sarah anything</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 16 }}>
                {messages.map((msg, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start', gap: 10 }}>
                    {msg.role === 'assistant' && (
                      <div style={{ width: 28, height: 28, borderRadius: '50%', flexShrink: 0, background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: 4 }}>
                        <Briefcase size={13} color="#fff" />
                      </div>
                    )}
                    <div
                      style={{ background: msg.role === 'user' ? '#667eea' : 'rgba(255,255,255,0.06)', color: '#fff', borderRadius: msg.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px', padding: '12px 16px', fontSize: 14, lineHeight: 1.65, maxWidth: '80%', border: msg.role === 'assistant' ? '1px solid rgba(255,255,255,0.08)' : 'none' }}
                      dangerouslySetInnerHTML={{ __html: renderContent(msg.content) }}
                    />
                  </div>
                ))}
                {chatLoading && (
                  <div style={{ display: 'flex', gap: 10 }}>
                    <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Briefcase size={13} color="#fff" />
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '18px 18px 18px 4px', padding: '12px 16px', fontSize: 14, color: 'rgba(255,255,255,0.4)' }}>Sarah is thinking…</div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, padding: '8px 12px' }}>
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={e => { setInput(e.target.value); const el = textareaRef.current; if (el) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 120) + 'px' } }}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat() } }}
                  placeholder="Ask Sarah to rewrite your summary, tailor bullets for a job, or anything else…"
                  rows={1}
                  style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', fontSize: 15, color: '#fff', resize: 'none', lineHeight: 1.5, paddingTop: 4, overflowY: 'hidden', maxHeight: 120 }}
                />
                <button
                  onClick={sendChat}
                  disabled={!input.trim() || chatLoading}
                  style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: '#fff', border: 'none', borderRadius: 8, width: 36, height: 36, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: !input.trim() || chatLoading ? 0.4 : 1, flexShrink: 0 }}
                >
                  <Send size={15} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div style={{ padding: '12px 16px', textAlign: 'center' }}>
        <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.2)', margin: 0 }}>
          Hayven · <Link href="/privacy" style={{ color: 'rgba(255,255,255,0.2)', textDecoration: 'none' }}>Privacy</Link>
        </p>
      </div>
    </div>
  )
}

export default function ResumeCoachPage() {
  return (
    <Suspense>
      <ResumeCoachInner />
    </Suspense>
  )
}
