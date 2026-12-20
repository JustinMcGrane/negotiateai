'use client'
import { useState, useRef, useEffect, Suspense } from 'react'
import { Send, Briefcase, Sparkles, ChevronDown, ChevronUp, Brain, Paperclip, FileText, X, Download, BookmarkCheck, Columns2, ClipboardList } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { Paywall } from '@/components/negotiate/Paywall'
import posthog from 'posthog-js'
import { readStream, readPaywall, PaywallError } from '@/lib/readStream'
import { track } from '@/lib/analytics'
import type { PaywallReason } from '@/lib/entitlements/policy'

type Message = { role: 'user' | 'assistant'; content: string; locked?: boolean }

function looksLikeResume(text: string) {
  // Must contain actual resume section headings as standalone lines (not just mentioned in prose)
  const lines = text.split('\n').map(l => l.replace(/\*\*/g, '').replace(/^#+\s*/, '').trim().toLowerCase())
  const SECTION_HEADINGS = ['experience', 'education', 'skills', 'summary', 'work history', 'professional experience', 'technical skills', 'professional summary', 'work experience', 'projects', 'certifications']
  const headingLines = lines.filter(l => SECTION_HEADINGS.some(h => l === h || l === h + ':'))
  return headingLines.length >= 2 && text.length > 400
}

function getFreeIntro(firstName?: string | null) {
  const hey = firstName ? `Hey ${firstName}!` : `Hey!`
  return `${hey} I'm Sarah, your personalized career coach, here to help you accomplish your goals and get the most out of the platform!\n\nWhat are you working on right now?`
}

function getProIntro(firstName?: string | null) {
  const hey = firstName ? `Hey ${firstName}!` : `Hey!`
  return `${hey} I'm Sarah, your personalized career coach, here to help you accomplish your goals and get the most out of the platform!\n\nI've got your profile pulled up and I'm ready to dig in. I can run mock interviews, coach you through a negotiation, review your resume, or help you figure out your next move. I'll remember everything we talk about so you never have to repeat yourself.\n\nWhat's the most pressing thing on your plate right now?`
}

const FREE_STARTERS = [
  'How do I negotiate my salary?',
  'What do recruiters look for in a resume?',
  'How do I get more interviews?',
  'Should I apply if I don\'t meet all the requirements?',
]

const PRO_STARTERS = [
  { label: 'Mock interview', prompt: 'Run me through a mock interview for my target role. Ask me the questions and give me feedback on my answers.' },
  { label: 'Negotiate my offer', prompt: 'I have an offer I want to negotiate. Walk me through it like you\'re my coach — roleplay as the recruiter and push back on my counter.' },
  { label: 'Review my resume', prompt: 'I want you to review my resume. I\'ll paste it here and I want honest, line-by-line feedback.' },
  { label: 'Build my strategy', prompt: 'Help me build a job search strategy. I want a real plan — target companies, timeline, and what to prioritize.' },
  { label: 'I just got rejected', prompt: 'I just got rejected from a role I really wanted. Help me process it and figure out what to do next.' },
  { label: 'Career pivot', prompt: 'I\'m thinking about pivoting careers. Help me figure out if it makes sense and how to position myself.' },
]

function RecruiterPageInner() {
  const searchParams = useSearchParams()
  const isCheckin = searchParams.get('checkin') === 'true'

  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const saved = sessionStorage.getItem('recruiter_messages')
      if (saved) {
        const parsed = JSON.parse(saved) as Message[]
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      }
    } catch {}
    return []
  })
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [used, setUsed] = useState(0)
  const [limitReached, setLimitReached] = useState(false)
  const [limit, setLimit] = useState<number | null>(null)
  const [paywall, setPaywall] = useState<{ reason: PaywallReason; source: string } | null>(null)
  const [guestLimit, setGuestLimit] = useState(false)
  const [sendError, setSendError] = useState('')
  const [greetingActions, setGreetingActions] = useState<{ label: string; prompt: string }[]>([])
  const [isPro, setIsPro] = useState(false)
  const [memory, setMemory] = useState<Record<string, string>>({})
  const [showMemory, setShowMemory] = useState(false)
  const [initialized, setInitialized] = useState(false)
  const [userHasSent, setUserHasSent] = useState(false)
  const [checkinTriggered, setCheckinTriggered] = useState(false)
  const [resumeText, setResumeText] = useState<string | null>(null)
  const [resumeFilename, setResumeFilename] = useState<string | null>(null)
  const [uploadLoading, setUploadLoading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [exportLoading, setExportLoading] = useState(false)
  const [savedIds, setSavedIds] = useState<Record<number, string>>({})
  const [savedResumes, setSavedResumes] = useState<{ id: string; title: string }[]>([])
  const [showResumePicker, setShowResumePicker] = useState(false)
  const [resumePickerLoading, setResumePickerLoading] = useState(false)
  const [sideBySideMsg, setSideBySideMsg] = useState<number | null>(null)
  const [jobDescription, setJobDescription] = useState('')
  const [showJobInput, setShowJobInput] = useState(false)
  const [jobDescriptionSaved, setJobDescriptionSaved] = useState('')
  const [atsScore, setAtsScore] = useState<null | { overallScore: number; sections: Record<string, { score: number; label: string; issue: string | null }>; topIssues: string[]; missingKeywords: string[] }>(null)
  const [atsLoading, setAtsLoading] = useState(false)
  const [suggestedPrompts, setSuggestedPrompts] = useState<string[]>([])
  const bottomRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const messagesRef = useRef(messages)
  const isProRef = useRef(isPro)

  useEffect(() => { messagesRef.current = messages }, [messages])

  // The server is the source of truth for plan and remaining messages (persists across refresh and sign-in).
  useEffect(() => {
    fetch('/api/entitlements', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        const f = d?.features?.sarah_chat
        if (!d?.authenticated || !f) return
        setIsPro(d.isPro === true)
        if (!d.isPro) {
          setUsed(f.used ?? 0)
          setLimit(f.limit ?? null)
          if (f.allowed === false) setLimitReached(true)
        }
      })
      .catch(() => {})
  }, [])
  useEffect(() => { isProRef.current = isPro }, [isPro])

  // Persist conversation across navigation
  useEffect(() => {
    if (messages.length > 1) {
      try { sessionStorage.setItem('recruiter_messages', JSON.stringify(messages)) } catch {}
    }
  }, [messages])

  useEffect(() => {
    function getHandoffMessage(): string | null {
      try {
        const urlParam = new URLSearchParams(window.location.search).get('handoff')
        if (urlParam === 'counter-offer') {
          return `I see you just built a counter-offer script. Want to roleplay the negotiation? I'll play the recruiter — you practice your ask and I'll push back the way they will in real life. Ready when you are.`
        }
        if (urlParam) {
          const urlData = JSON.parse(urlParam)
          if (urlData.context === 'offer') {
            return `I've looked at your offer evaluation — it came back as **${urlData.verdict}** with a score of ${urlData.score}/100. Here's what I'd focus on negotiating:\n\n${urlData.negotiate?.map((n: string, i: number) => `${i + 1}. ${n}`).join('\n')}\n\nWant to roleplay the negotiation conversation, or would you like help crafting the actual ask?`
          }
        }
        const stored = localStorage.getItem('sarah_handoff')
        if (stored) {
          localStorage.removeItem('sarah_handoff')
          const data = JSON.parse(stored)
          if (data.priorities) {
            return `I've seen your resume analysis — overall score of ${data.score}. Here's what I want to focus on:\n\n**Top priorities:**\n${data.priorities.map((p: string) => `• ${p}`).join('\n')}\n\n**Critical issues:**\n${data.issues?.map((i: string) => `• ${i}`).join('\n') ?? ''}\n\nWhere would you like to start? I can rewrite specific bullets, overhaul your summary, or help tailor it to a specific job.`
          }
        }
      } catch { /* ignore */ }
      return null
    }

    async function init() {
      const statusRes = await fetch('/api/subscription-status').catch(() => null)
      const status = statusRes ? await statusRes.json().catch(() => ({})) : {}
      if (!status.userId) {
        setInitialized(true)
        return
      }
      // If messages restored from sessionStorage, skip the intro fetch
      if (messagesRef.current.length > 0) {
        try {
          const res = await fetch('/api/sarah-memory')
          const data = await res.json()
          setMemory(data.memory ?? {})
          setIsPro(data.isPro === true)
          fetch('/api/resumes').then(r => r.json()).then(d => setSavedResumes(d.resumes ?? [])).catch(() => {})
        } catch {}
        setInitialized(true)
        return
      }

      const handoffMsg = getHandoffMessage()
      try {
        const [memRes, resumesRes] = await Promise.all([
          fetch('/api/sarah-memory'),
          fetch('/api/resumes'),
        ])
        const data = await memRes.json()
        setMemory(data.memory ?? {})
        const proUser = data.isPro === true
        setIsPro(proUser)
        const resumesData = await resumesRes.json().catch(() => ({}))
        setSavedResumes(resumesData.resumes ?? [])

        // Check for returning-user context
        const profileRes = await fetch('/api/profile-context').catch(() => null)
        if (profileRes?.ok) {
          const pd = await profileRes.json()
          if (pd.profile?.lastSessionSummary && !handoffMsg) {
            const { lastSessionSummary, lastSessionAt } = pd.profile
            const daysSince = lastSessionAt ? Math.floor((Date.now() - new Date(lastSessionAt).getTime()) / 86400000) : null
            const timeAgo = daysSince === 0 ? 'earlier today' : daysSince === 1 ? 'yesterday' : daysSince ? `${daysSince} days ago` : 'recently'
            setMessages([{ role: 'assistant', content: `Welcome back! Last time (${timeAgo}) we covered: ${lastSessionSummary} Want to pick up where we left off, or is there something new on your mind?` }])
            setInitialized(true)
            return
          }
        }

        // Open from what the user already told us (their goal, current and target role), not a blank "what are you working on?".
        const cp = await fetch('/api/career-profile', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).catch(() => null)
        const known = cp?.greeting?.known ? cp.greeting : null
        if (known) setGreetingActions(known.actions ?? [])
        setMessages([{ role: 'assistant', content: handoffMsg ?? known?.message ?? (proUser ? getProIntro(data.firstName) : getFreeIntro(data.firstName)) }])
      } catch {
        setMessages([{ role: 'assistant', content: handoffMsg ?? getFreeIntro() }])
      }
      setInitialized(true)
    }
    init()
  }, [])

  useEffect(() => {
    if (!initialized || !isCheckin || checkinTriggered) return
    setCheckinTriggered(true)
    const checkinMsg = "I'd like to do my quarterly check-in. Can you help me review my progress and update my career strategy?"
    setTimeout(() => send(checkinMsg, { automated: true }), 500)
  }, [initialized, isCheckin, checkinTriggered]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!userHasSent) return
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, userHasSent])

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadLoading(true)
    setUploadError(null)
    try {
      const form = new FormData()
      form.append('file', file)
      const res = await fetch('/api/parse-resume', { method: 'POST', body: form })
      if (!res.ok) { setUploadError('Failed to read file.'); return }
      // PDF streams, DOCX/TXT returns JSON
      const contentType = res.headers.get('content-type') ?? ''
      const data = contentType.includes('text/plain') ? await readStream(res) : await res.json()
      setResumeText(data.text as string)
      setResumeFilename(data.filename as string)
      track('resume_uploaded', { source: 'sarah_chat' })
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `📎 *${data.filename as string}* uploaded. Ask me anything about it.`,
      }])
      setTimeout(() => textareaRef.current?.focus(), 50)
      // Persist to Sarah's memory for next session (Pro users)
      if (isPro) {
        fetch('/api/save-resume-memory', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ resumeText: data.text, filename: data.filename }),
        }).catch(() => {})
      }
      // Auto-save to Resume Vault
      const title = (data.filename as string).replace(/\.[^.]+$/, '')
      fetch('/api/save-resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: data.text, title }),
      }).then(r => r.json()).then(d => {
        if (d.id) setSavedResumes(prev => [{ id: d.id, title: d.title }, ...prev.filter(r => r.title !== d.title)])
      }).catch(() => {})
      // ATS score in background
      setAtsLoading(true)
      fetch('/api/ats-score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resumeText: data.text, jobDescription: jobDescriptionSaved || undefined }),
      }).then(r => readStream(r)).then(d => { if (d.overallScore !== undefined) setAtsScore(d as Parameters<typeof setAtsScore>[0]) }).catch(() => {}).finally(() => setAtsLoading(false))
    } catch {
      setUploadError('Something went wrong. Please try again.')
    } finally {
      setUploadLoading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  async function loadSavedResume(id: string, title: string) {
    setResumePickerLoading(true)
    try {
      const res = await fetch(`/api/resumes/${id}`)
      if (!res.ok) return
      const data = await res.json()
      setResumeText(data.content)
      setResumeFilename(title)
      setShowResumePicker(false)
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `I've loaded your resume "${title}". What would you like help with — feedback, rewriting sections, ATS optimization, or tailoring it for a specific role?`,
      }])
    } catch {}
    finally { setResumePickerLoading(false) }
  }

  async function saveResume(content: string, msgIndex: number) {
    try {
      const res = await fetch('/api/save-resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content,
          title: resumeFilename ? `Resume – ${resumeFilename.replace(/\.[^.]+$/, '')}` : 'Resume',
        }),
      })
      if (res.ok) {
        const data = await res.json()
        setSavedIds(prev => ({ ...prev, [msgIndex]: data.id }))
        if (data.id) setSavedResumes(prev => [{ id: data.id, title: data.title }, ...prev.filter(r => r.id !== data.id)])
      }
    } catch {}
  }

  async function exportPDF(content: string) {
    if (!isPro) {
      // A locked PDF download is its own paywall. It must never claim the user's messages are used up.
      track('premium_feature_clicked', { feature: 'resume_download', source: 'chat' })
      setPaywall({ reason: 'resume_download_locked', source: 'chat_pdf' })
      return
    }
    setExportLoading(true)
    try {
      const res = await fetch('/api/export-resume-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      })
      if (!res.ok) {
        const errText = await res.text().catch(() => '')
        console.error('PDF export failed:', res.status, errText)
        throw new Error(`Export failed: ${res.status}`)
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'resume-hayven.pdf'
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error('PDF export error:', err)
      alert('PDF export failed. Please try again.')
    } finally {
      setExportLoading(false)
    }
  }

  async function generateFollowUps(lastReply: string) {
    try {
      const res = await fetch('/api/negotiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: `Based on this career coaching response, suggest 3 short follow-up questions the user might want to ask. Return ONLY a JSON array of 3 strings, each under 10 words.\n\nResponse:\n${lastReply.slice(0, 1000)}` }],
          systemPrompt: 'You generate short follow-up question suggestions. Return only a JSON array of 3 strings.',
          mode: 'followup',
        }),
      })
      const data = await readStream(res)
      const match = (data.reply as string | undefined)?.match(/\[[\s\S]*?\]/)
      if (match) {
        const prompts = JSON.parse(match[0])
        if (Array.isArray(prompts)) setSuggestedPrompts(prompts.slice(0, 3))
      }
    } catch {}
  }

  async function send(text?: string, opts: { automated?: boolean } = {}) {
    const content = (text ?? input).trim()
    if (!content || loading || limitReached) return
    const userMsg: Message = { role: 'user', content }
    setMessages(prev => [...prev, userMsg])
    setUserHasSent(true)
    setInput('')
    setLoading(true)
    setSuggestedPrompts([])
    setSendError('')
    const requestId = crypto.randomUUID()
    if (!opts.automated) track('first_chat_message_sent', { feature: 'sarah_chat' }, { dedupeKey: 'chat' })

    // On any failure the unsent message goes back to the input box and out of the transcript,
    // so nothing the user typed is lost and failed turns never pollute the conversation history.
    const restore = () => {
      setMessages(prev => (prev[prev.length - 1] === userMsg ? prev.slice(0, -1) : prev))
      if (!opts.automated) setInput(content)
    }

    try {
      const jobContext = jobDescriptionSaved
        ? `\n\nThe user has provided a job description they are targeting:\n---\n${jobDescriptionSaved}\n---\nWhen reviewing their resume or giving advice, compare it directly against this job description.`
        : ''
      const allMessages = [...messages, userMsg]
      const res = await fetch('/api/recruiter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: allMessages,
          resumeContext: resumeText,
          requestId,
          automated: opts.automated === true,
          ...(jobContext ? { contextNote: jobContext } : {}),
        }),
      })

      // Server-confirmed limit for a signed-in user.
      const pw = await readPaywall(res)
      if (pw) {
        restore()
        if (typeof pw.detail.used === 'number') setUsed(pw.detail.used)
        if (typeof pw.detail.limit === 'number') setLimit(pw.detail.limit)
        if (pw.reason === 'chat_limit_reached') setLimitReached(true)
        setPaywall({ reason: pw.reason as PaywallReason, source: 'chat' })
        return
      }

      // Visitor (not signed in) reached the free preview limit: invite them to create an account, not to pay.
      if (res.status === 429) {
        restore()
        setGuestLimit(true)
        setLimitReached(true)
        return
      }

      if (!res.ok) {
        restore()
        setSendError("Sorry, I ran into an issue. You have not been charged a message — please try again.")
        return
      }

      const data = await readStream(res)

      if (data.used !== undefined) setUsed(data.used as number)
      if (typeof data.limit === 'number') setLimit(data.limit)
      if (!data.isPro && data.remaining === 0) setLimitReached(true)
      posthog.capture('sarah_message_sent', { message_count: data.used ?? 0 })
      track('first_ai_response_received', { feature: 'sarah_chat' }, { dedupeKey: 'sarah' })

      if (data.isPro && !isPro) {
        setIsPro(true)
        fetch('/api/sarah-memory').then(r => r.json()).then(d => setMemory(d.memory ?? {}))
        if (messages.length === 1) {
          setMessages([
            { role: 'assistant', content: getProIntro() },
            userMsg,
            { role: 'assistant', content: data.content as string },
          ])
          return
        }
      }

      let replyContent = data.content as string
      replyContent = replyContent.replace(/\[ASSESSMENT_COMPLETE\][\s\S]*?\[\/ASSESSMENT_COMPLETE\]/, '').trim()
      const locked = data.locked as { reason?: string } | null

      setMessages(prev => {
        const next = [...prev, { role: 'assistant' as const, content: replyContent, ...(locked ? { locked: true } : {}) }]
        // Only a complete, unlocked resume is saved. A free preview is never stored as if it were the full document.
        if (!locked && looksLikeResume(replyContent)) {
          setTimeout(() => saveResume(replyContent, next.length - 1), 0)
        }
        return next
      })

      if (locked) track('premium_feature_clicked', { feature: 'resume_rewrite', source: 'chat_preview' }, { dedupeKey: 'preview' })
      generateFollowUps(replyContent)
    } catch (err) {
      restore()
      if (err instanceof PaywallError) {
        if (typeof err.detail.used === 'number') setUsed(err.detail.used)
        if (err.reason === 'chat_limit_reached') setLimitReached(true)
        setPaywall({ reason: err.reason as PaywallReason, source: 'chat' })
      } else {
        const msg = err instanceof Error ? err.message : ''
        setSendError(msg && msg.includes('not been charged') ? msg : 'Something went wrong. You have not been charged a message — please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  function renderContent(text: string) {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/\n/g, '<br />')
  }

  function autoResize() {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 120) + 'px'
  }

  const remaining = limit === null ? null : Math.max(0, limit - used)
  const memoryEntries = Object.entries(memory).filter(([, v]) => v)
  const memoryLabels: Record<string, string> = {
    targetRole: 'Target role',
    currentRole: 'Current role',
    targetCompany: 'Target company',
    salaryTarget: 'Salary target',
    interviewStage: 'Interview stage',
    goals: 'Goals',
    background: 'Background',
    challenges: 'Challenges',
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', maxWidth: 800, margin: '0 auto', padding: '0 24px', overflow: 'hidden' }} data-component="recruiter-page">
      {paywall && (
        <Paywall
          reason={paywall.reason}
          source={paywall.source}
          context={{ used, remaining }}
          returnPath="/recruiter"
          onClose={() => setPaywall(null)}
        />
      )}
      {/* Header */}
      <div style={{ padding: '24px 0 16px', borderBottom: '0.5px solid var(--color-border-tertiary)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 44, height: 44, borderRadius: '50%',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Briefcase size={20} color="#fff" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <h1 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>Sarah</h1>
              <span style={{
                fontSize: 10,
                background: isPro ? 'linear-gradient(135deg, #667eea, #764ba2)' : '#10b981',
                color: '#fff', borderRadius: 4, padding: '2px 6px', fontWeight: 600,
              }}>
                {isPro ? 'PRO COACH' : 'CAREER COACH'}
              </span>
            </div>
            <p style={{ fontSize: 12, color: 'var(--color-text-secondary)', margin: 0 }}>
              Your personalized career coach
            </p>
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
            {isPro && memoryEntries.length > 0 && (
              <button
                onClick={() => setShowMemory(v => !v)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 4,
                  background: 'rgba(102,126,234,0.1)', border: '1px solid rgba(102,126,234,0.2)',
                  borderRadius: 6, padding: '4px 10px', cursor: 'pointer',
                  fontSize: 11, color: '#667eea', fontWeight: 500,
                }}
              >
                <Brain size={12} />
                Context
                {showMemory ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
              </button>
            )}
            {remaining !== null && !limitReached && !isPro && (
              <span style={{ fontSize: 11, color: 'var(--color-text-tertiary)' }}>
                {remaining} free {remaining === 1 ? 'message' : 'messages'} left
              </span>
            )}
            <Sparkles size={16} color="#f59e0b" />
          </div>
        </div>

        {/* Memory panel */}
        {isPro && showMemory && memoryEntries.length > 0 && (
          <div style={{
            marginTop: 12,
            background: 'rgba(102,126,234,0.06)',
            border: '1px solid rgba(102,126,234,0.15)',
            borderRadius: 8, padding: '12px 16px',
            display: 'flex', flexWrap: 'wrap', gap: '8px 24px',
          }}>
            {memoryEntries.map(([key, value]) => (
              <div key={key}>
                <span style={{ fontSize: 10, color: '#667eea', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  {memoryLabels[key] ?? key}
                </span>
                <p style={{ margin: '1px 0 0', fontSize: 12, color: 'var(--color-text-primary)' }}>{value}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Messages */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '20px 0', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {!initialized && (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
            <div style={{
              width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Briefcase size={13} color="#fff" />
            </div>
            <div style={{
              background: 'var(--color-background-secondary)',
              border: '0.5px solid var(--color-border-tertiary)',
              borderRadius: '18px 18px 18px 4px',
              padding: '12px 16px', width: 220, height: 44,
              opacity: 0.5,
            }} />
          </div>
        )}
        {messages.map((msg, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
            {msg.role === 'assistant' && (
              <div style={{
                width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                marginRight: 8, marginTop: 4,
              }}>
                <Briefcase size={13} color="#fff" />
              </div>
            )}
            <div style={{ maxWidth: '75%', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div
                style={{
                  background: msg.role === 'user' ? '#141414' : 'var(--color-background-secondary)',
                  color: msg.role === 'user' ? '#fff' : 'var(--color-text-primary)',
                  borderRadius: msg.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                  padding: '12px 16px', fontSize: 14, lineHeight: 1.6,
                  border: msg.role === 'assistant' ? '0.5px solid var(--color-border-tertiary)' : 'none',
                }}
                dangerouslySetInnerHTML={{ __html: renderContent(msg.content) }}
              />
              {/* Free preview of a full resume: offer the specific upgrade for it */}
              {msg.role === 'assistant' && msg.locked && (
                <button
                  onClick={() => setPaywall({ reason: 'resume_rewrite_locked', source: 'chat_preview' })}
                  style={{
                    alignSelf: 'flex-start', minHeight: 40,
                    background: 'linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)', color: '#fff',
                    border: 'none', borderRadius: 8, padding: '8px 14px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                  }}
                >
                  Unlock my full resume
                </button>
              )}
              {/* Resume action buttons */}
              {msg.role === 'assistant' && looksLikeResume(msg.content) && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    onClick={() => exportPDF(msg.content)}
                    disabled={exportLoading}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 6,
                      background: isPro ? 'rgba(102,126,234,0.1)' : 'rgba(245,158,11,0.1)',
                      border: isPro ? '1px solid rgba(102,126,234,0.3)' : '1px solid rgba(245,158,11,0.4)',
                      borderRadius: 8, padding: '6px 12px', fontSize: 12,
                      color: isPro ? '#667eea' : '#d97706',
                      cursor: 'pointer', opacity: exportLoading ? 0.5 : 1,
                    }}
                  >
                    {isPro ? <Download size={12} /> : <span style={{ fontSize: 11 }}>🔒</span>}
                    {exportLoading ? 'Exporting…' : isPro ? 'Download PDF' : 'Download PDF — Pro'}
                  </button>
                  {resumeText && (
                    <button
                      onClick={() => setSideBySideMsg(sideBySideMsg === i ? null : i)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 6,
                        background: sideBySideMsg === i ? 'rgba(74,222,128,0.1)' : 'var(--color-background-secondary)',
                        border: `0.5px solid ${sideBySideMsg === i ? 'rgba(74,222,128,0.4)' : 'var(--color-border-tertiary)'}`,
                        borderRadius: 8, padding: '6px 12px', fontSize: 12,
                        color: sideBySideMsg === i ? '#4ade80' : 'var(--color-text-secondary)',
                        cursor: 'pointer',
                      }}
                    >
                      <Columns2 size={12} />
                      {sideBySideMsg === i ? 'Close compare' : 'Compare'}
                    </button>
                  )}
                  {savedIds[i] && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#10b981' }}>
                      <BookmarkCheck size={12} />
                      Saved to Resume Vault
                    </div>
                  )}
                </div>
              )}
              {/* Side-by-side compare view */}
              {sideBySideMsg === i && resumeText && (
                <div style={{
                  display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 8,
                  background: 'var(--color-background-secondary)',
                  border: '0.5px solid var(--color-border-tertiary)',
                  borderRadius: 12, padding: 14, fontSize: 12, lineHeight: 1.6,
                }}>
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--color-text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>Original</div>
                    <pre style={{ whiteSpace: 'pre-wrap', color: 'var(--color-text-secondary)', fontFamily: 'inherit', margin: 0, fontSize: 11 }}>{resumeText.slice(0, 3000)}</pre>
                  </div>
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 600, color: '#10b981', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>Sarah&apos;s version</div>
                    <div style={{ fontSize: 11 }} dangerouslySetInnerHTML={{ __html: renderContent(msg.content) }} />
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}

        {/* ATS Score panel */}
        {(atsLoading || atsScore) && (
          <div style={{
            background: 'var(--color-background-secondary)',
            border: '0.5px solid var(--color-border-tertiary)',
            borderRadius: 14, padding: '16px 18px', marginTop: 4, marginLeft: 36,
          }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 12 }}>ATS Score</div>
            {atsLoading ? (
              <div style={{ fontSize: 13, color: 'var(--color-text-tertiary)' }}>Analyzing resume…</div>
            ) : atsScore ? (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
                  <div style={{
                    width: 56, height: 56, borderRadius: '50%', flexShrink: 0,
                    background: `conic-gradient(${atsScore.overallScore >= 70 ? '#10b981' : atsScore.overallScore >= 45 ? '#f59e0b' : '#ef4444'} ${atsScore.overallScore * 3.6}deg, var(--color-border-tertiary) 0deg)`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <div style={{ width: 42, height: 42, borderRadius: '50%', background: 'var(--color-background-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <span style={{ fontSize: 13, fontWeight: 700 }}>{atsScore.overallScore}</span>
                    </div>
                  </div>
                  <div style={{ flex: 1 }}>
                    {Object.values(atsScore.sections).map((s) => (
                      <div key={s.label} style={{ marginBottom: 6 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--color-text-secondary)', marginBottom: 3 }}>
                          <span>{s.label}</span><span>{s.score}</span>
                        </div>
                        <div style={{ height: 4, borderRadius: 2, background: 'var(--color-border-tertiary)', overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${s.score}%`, borderRadius: 2, background: s.score >= 70 ? '#10b981' : s.score >= 45 ? '#f59e0b' : '#ef4444', transition: 'width 0.6s' }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                {atsScore.topIssues.length > 0 && (
                  <div style={{ marginBottom: 10 }}>
                    <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginBottom: 6 }}>Top fixes</div>
                    {atsScore.topIssues.slice(0, 2).map((issue, idx) => (
                      <div key={idx} style={{ fontSize: 12, color: 'var(--color-text-primary)', marginBottom: 4, paddingLeft: 10, borderLeft: '2px solid #f59e0b' }}>{issue}</div>
                    ))}
                  </div>
                )}
                {atsScore.missingKeywords.length > 0 && (
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginBottom: 6 }}>Missing keywords</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {atsScore.missingKeywords.slice(0, 5).map((kw, idx) => (
                        <span key={idx} style={{ fontSize: 11, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 6, padding: '2px 8px', color: '#ef4444' }}>{kw}</span>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : null}
          </div>
        )}

        {loading && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{
              width: 28, height: 28, borderRadius: '50%',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Briefcase size={13} color="#fff" />
            </div>
            <div style={{
              background: 'var(--color-background-secondary)',
              border: '0.5px solid var(--color-border-tertiary)',
              borderRadius: '18px 18px 18px 4px',
              padding: '12px 16px', fontSize: 14,
            }}>
              <span style={{ opacity: 0.5 }}>Sarah is thinking…</span>
            </div>
          </div>
        )}

        {/* Suggested follow-up prompts */}
        {suggestedPrompts.length > 0 && !loading && (
          <div style={{ paddingLeft: 36, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {suggestedPrompts.map(p => (
              <button key={p} onClick={() => { setSuggestedPrompts([]); send(p) }} style={{
                background: 'rgba(102,126,234,0.08)', border: '0.5px solid rgba(102,126,234,0.3)',
                borderRadius: 20, padding: '6px 13px', fontSize: 12, color: '#667eea',
                cursor: 'pointer',
              }}>
                {p}
              </button>
            ))}
          </div>
        )}

        {/* Goal-specific actions from the user's own profile */}
        {greetingActions.length > 0 && messages.length === 1 && !loading && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingLeft: 36 }}>
            {greetingActions.map(a => (
              <button
                key={a.label}
                onClick={() => { track('recommended_action_clicked', { source: 'sarah_greeting', action: a.label.slice(0, 40) }); send(a.prompt) }}
                style={{ background: 'var(--color-background-secondary)', border: '0.5px solid var(--color-border-tertiary)', borderRadius: 20, padding: '9px 16px', minHeight: 40, fontSize: 13, cursor: 'pointer', color: 'var(--color-text-primary)' }}
              >
                {a.label}
              </button>
            ))}
          </div>
        )}

        {/* Pro starter prompts */}
        {isPro && messages.length === 1 && !loading && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingLeft: 36 }}>
            <div style={{ display: greetingActions.length === 0 ? 'flex' : 'none', flexWrap: 'wrap', gap: 8 }}>
              {PRO_STARTERS.map(s => (
                <button
                  key={s.label}
                  onClick={() => send(s.prompt)}
                  style={{
                    background: 'var(--color-background-secondary)',
                    border: '0.5px solid var(--color-border-tertiary)',
                    borderRadius: 20, padding: '7px 14px',
                    fontSize: 12, cursor: 'pointer',
                    color: 'var(--color-text-primary)',
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
            {!resumeFilename && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <div
                  onClick={() => !uploadLoading && fileInputRef.current?.click()}
                  onDragOver={e => { e.preventDefault(); setDragOver(true) }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={e => {
                    e.preventDefault()
                    setDragOver(false)
                    const file = e.dataTransfer.files?.[0]
                    if (file && fileInputRef.current) {
                      const dt = new DataTransfer()
                      dt.items.add(file)
                      fileInputRef.current.files = dt.files
                      fileInputRef.current.dispatchEvent(new Event('change', { bubbles: true }))
                    }
                  }}
                  style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                    gap: 8, background: dragOver ? 'rgba(102,126,234,0.15)' : 'rgba(102,126,234,0.06)',
                    border: `1.5px dashed ${dragOver ? '#667eea' : 'rgba(102,126,234,0.35)'}`,
                    borderRadius: 12, padding: '20px 24px', cursor: uploadLoading ? 'default' : 'pointer',
                    transition: 'all 0.15s', maxWidth: 360,
                  }}
                >
                  <Paperclip size={18} color="#667eea" style={{ opacity: uploadLoading ? 0.5 : 1 }} />
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#667eea' }}>
                      {uploadLoading ? 'Reading file…' : 'Upload your resume'}
                    </div>
                    {!uploadLoading && (
                      <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginTop: 2 }}>
                        Drag & drop or click to browse · PDF, DOCX, or TXT
                      </div>
                    )}
                  </div>
                </div>
                {savedResumes.length > 0 && (
                  <button
                    onClick={() => setShowResumePicker(v => !v)}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 8,
                      background: 'rgba(16,185,129,0.08)', border: '0.5px solid rgba(16,185,129,0.3)',
                      borderRadius: 12, padding: '10px 16px', fontSize: 13, fontWeight: 600,
                      color: '#10b981', cursor: 'pointer', alignSelf: 'flex-start',
                    }}
                  >
                    <FileText size={14} />
                    Use saved resume
                  </button>
                )}
              </div>
            )}
            {showResumePicker && savedResumes.length > 0 && (
              <div style={{
                background: 'var(--color-background-secondary)',
                border: '0.5px solid var(--color-border-tertiary)',
                borderRadius: 10, overflow: 'hidden', maxWidth: 360,
              }}>
                {savedResumes.map(r => (
                  <button
                    key={r.id}
                    onClick={() => loadSavedResume(r.id, r.title)}
                    disabled={resumePickerLoading}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10,
                      width: '100%', background: 'none', border: 'none',
                      borderBottom: '0.5px solid var(--color-border-tertiary)',
                      padding: '10px 14px', fontSize: 13, color: 'var(--color-text-primary)',
                      cursor: 'pointer', textAlign: 'left',
                    }}
                  >
                    <FileText size={13} color="#10b981" style={{ flexShrink: 0 }} />
                    {r.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Free starter prompts */}
        {!isPro && greetingActions.length === 0 && messages.length === 1 && !loading && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingLeft: 36 }}>
            {FREE_STARTERS.map(s => (
              <button
                key={s}
                onClick={() => send(s)}
                style={{
                  background: 'var(--color-background-secondary)',
                  border: '0.5px solid var(--color-border-tertiary)',
                  borderRadius: 20, padding: '7px 14px',
                  fontSize: 12, cursor: 'pointer',
                  color: 'var(--color-text-primary)',
                }}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input / Limit */}
      {limitReached ? (
        <div style={{ padding: '20px 0 24px', borderTop: '0.5px solid var(--color-border-tertiary)' }}>
          {guestLimit ? (
            <>
              <a
                href="/signup?intent=salary"
                style={{
                  display: 'block', width: '100%', boxSizing: 'border-box',
                  background: 'linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)',
                  color: '#fff', borderRadius: 10, padding: '14px 20px', fontSize: 14, fontWeight: 700,
                  textAlign: 'center', textDecoration: 'none',
                }}
              >
                Create a free account to keep going
              </a>
              <p style={{ fontSize: 11, color: 'var(--color-text-tertiary)', textAlign: 'center', marginTop: 8 }}>
                You&apos;ve reached the preview limit. A free account saves your conversation.
              </p>
            </>
          ) : (
            <>
              <button
                onClick={() => setPaywall({ reason: 'chat_limit_reached', source: 'chat_limit_bar' })}
                style={{
                  width: '100%', minHeight: 48,
                  background: 'linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)',
                  color: '#fff', border: 'none', borderRadius: 10,
                  padding: '14px 20px', fontSize: 14, fontWeight: 700,
                  cursor: 'pointer', textAlign: 'center',
                }}
              >
                Continue with Sarah — $20/month
              </button>
              <p style={{ fontSize: 11, color: 'var(--color-text-tertiary)', textAlign: 'center', marginTop: 8 }}>
                {limit !== null ? `You've used your ${limit} free ${limit === 1 ? 'message' : 'messages'}.` : "You've used your free messages."} Your conversation is still here.
              </p>
            </>
          )}
        </div>
      ) : (
        <div style={{ padding: '12px 0 24px' }}>
          <input ref={fileInputRef} type="file" accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" style={{ display: 'none' }} onChange={handleFileUpload} />
          {uploadError && (
            <div style={{ fontSize: 12, color: '#ef4444', marginBottom: 8 }}>{uploadError}</div>
          )}
          {sendError && (
            <div role="alert" style={{ fontSize: 12, color: '#ef4444', marginBottom: 8 }}>{sendError}</div>
          )}
          {resumeFilename && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, background: 'rgba(102,126,234,0.08)', border: '0.5px solid rgba(102,126,234,0.3)', borderRadius: 8, padding: '6px 10px', width: 'fit-content' }}>
              <FileText size={13} color="#667eea" />
              <span style={{ fontSize: 12, color: '#667eea', fontWeight: 500 }}>{resumeFilename}</span>
              <button onClick={() => { setResumeText(null); setResumeFilename(null) }} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', color: '#667eea', opacity: 0.6 }}>
                <X size={13} />
              </button>
            </div>
          )}
          {jobDescriptionSaved && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, background: 'rgba(16,185,129,0.08)', border: '0.5px solid rgba(16,185,129,0.3)', borderRadius: 8, padding: '6px 10px', width: 'fit-content' }}>
              <ClipboardList size={13} color="#10b981" />
              <span style={{ fontSize: 12, color: '#10b981', fontWeight: 500 }}>Job description added</span>
              <button onClick={() => { setJobDescriptionSaved(''); setJobDescription('') }} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', color: '#10b981', opacity: 0.6 }}>
                <X size={13} />
              </button>
            </div>
          )}
          {showJobInput && (
            <div style={{ marginBottom: 8, background: 'var(--color-background-secondary)', border: '0.5px solid var(--color-border-tertiary)', borderRadius: 10, padding: 10 }}>
              <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginBottom: 6 }}>Paste job description — Sarah will compare your resume against it</div>
              <textarea
                value={jobDescription}
                onChange={e => setJobDescription(e.target.value)}
                placeholder="Paste the full job posting here…"
                rows={5}
                style={{ width: '100%', background: 'transparent', border: 'none', outline: 'none', fontSize: 13, color: 'var(--color-text-primary)', resize: 'none', lineHeight: 1.5, boxSizing: 'border-box' }}
              />
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <button
                  onClick={() => { setJobDescriptionSaved(jobDescription); setShowJobInput(false); track('job_description_added', { source: 'sarah_chat' }, { dedupeKey: 'jd_chat' }) }}
                  disabled={!jobDescription.trim()}
                  style={{
                    background: '#667eea', color: '#fff', border: 'none', borderRadius: 7,
                    padding: '6px 14px', fontSize: 12, fontWeight: 600, cursor: 'pointer',
                    opacity: !jobDescription.trim() ? 0.5 : 1,
                  }}
                >
                  Save
                </button>
                <button
                  onClick={() => { setShowJobInput(false); setJobDescription('') }}
                  style={{ background: 'none', border: '0.5px solid var(--color-border-tertiary)', borderRadius: 7, padding: '6px 14px', fontSize: 12, cursor: 'pointer', color: 'var(--color-text-secondary)' }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
          <div style={{
            display: 'flex', gap: 8,
            background: 'var(--color-background-secondary)',
            border: '0.5px solid var(--color-border-tertiary)',
            borderRadius: 12, padding: '8px 12px',
          }}>
            <button
              onClick={() => !uploadLoading && fileInputRef.current?.click()}
              disabled={uploadLoading}
              title="Upload resume (PDF, DOCX, or TXT)"
              style={{
                background: 'none', border: 'none',
                color: uploadLoading ? '#667eea' : resumeFilename ? '#667eea' : 'var(--color-text-secondary)',
                cursor: uploadLoading ? 'default' : 'pointer',
                padding: '4px 6px', display: 'flex', alignItems: 'center', flexShrink: 0,
              }}
            >
              {uploadLoading ? (
                <span style={{ width: 17, height: 17, border: '2px solid currentColor', borderTopColor: 'transparent', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.8s linear infinite' }} />
              ) : (
                <Paperclip size={17} />
              )}
            </button>
            <button
              onClick={() => setShowJobInput(v => !v)}
              title="Add job description"
              style={{
                background: 'none', border: 'none',
                color: jobDescriptionSaved ? '#10b981' : 'var(--color-text-secondary)',
                cursor: 'pointer', padding: '4px 6px', display: 'flex', alignItems: 'center', flexShrink: 0,
              }}
            >
              <ClipboardList size={17} />
            </button>
            <textarea
              ref={textareaRef}
              value={input}
              onChange={e => { setInput(e.target.value); autoResize() }}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
              placeholder={isPro ? 'Ask Sarah anything — she remembers your context…' : 'Ask Sarah anything about your job search…'}
              rows={1}
              style={{
                flex: 1, background: 'transparent', border: 'none', outline: 'none',
                fontSize: 14, color: 'var(--color-text-primary)', resize: 'none',
                lineHeight: 1.5, paddingTop: 4, minHeight: 28, maxHeight: 120,
              }}
            />
            <button
              onClick={() => send()}
              disabled={!input.trim() || loading}
              style={{
                background: isPro ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' : '#141414',
                color: '#fff', border: 'none',
                borderRadius: 8, width: 36, height: 36, cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                opacity: !input.trim() || loading ? 0.4 : 1,
                flexShrink: 0,
              }}
            >
              <Send size={15} />
            </button>
          </div>
          <p style={{ fontSize: 11, color: 'var(--color-text-tertiary)', textAlign: 'center', marginTop: 8 }}>
            {isPro
              ? 'Sarah remembers your context across sessions and coaches you through every stage of your search.'
              : 'Sarah is here to help you accomplish your goals and get the most out of the platform.'}
          </p>
        </div>
      )}
    </div>
  )
}

export default function RecruiterPage() {
  return (
    <Suspense fallback={<div style={{ padding: 40 }}>Loading…</div>}>
      <RecruiterPageInner />
    </Suspense>
  )
}
