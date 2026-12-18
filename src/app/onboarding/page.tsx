'use client'
import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Send, Briefcase, ArrowRight } from 'lucide-react'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/client'
import { readStream } from '@/lib/readStream'
import { track } from '@/lib/analytics'
import { destinationForIntent, getAcquisition, safeInternalPath, type Intent } from '@/lib/acquisition'
import { takeWorthContext } from '@/lib/worth-context'

type Message = { role: 'user' | 'assistant'; content: string }
type Action = { label: string; href: string }

const STORE_KEY = 'hayven_onboarding_v2'

// Short, intent-aware opening. It asks for the two things we need and nothing else.
function openingFor(intent: Intent | null): string {
  switch (intent) {
    case 'resume':
      return "Hey! I'm Sarah. I'll help you get your resume ready. Tell me what you do now and what kind of role you're aiming for."
    case 'job_tracker':
      return "Hey! I'm Sarah. I'll help you keep your job search organized. Tell me what you do now and what kind of role you're searching for."
    case 'cover_letter':
      return "Hey! I'm Sarah. I'll help you write a strong cover letter. Tell me what you do now and what role you're applying for."
    case 'interview':
      return "Hey! I'm Sarah. I'll help you prepare for your interviews. Tell me what you do now and what role you're interviewing for."
    case 'salary':
      return "Hey! I'm Sarah. I'll help you get paid what you're worth. Tell me what you do now and what you want to accomplish, such as a raise, a better offer, or a new role."
    default:
      return "Hey! I'm Sarah, your career coach. In a sentence or two: what do you do now, and what are you trying to accomplish?"
  }
}

export default function OnboardingPage() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [complete, setComplete] = useState(false)
  const [actions, setActions] = useState<Action[]>([])
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [error, setError] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const router = useRouter()

  // Restore an in-progress conversation after a refresh; otherwise start with the intent-aware opening.
  useEffect(() => {
    let restored = false
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) ?? 'null')
      if (saved && Array.isArray(saved.messages) && saved.messages.length > 0) {
        setMessages(saved.messages)
        setComplete(!!saved.complete)
        setActions(saved.actions ?? [])
        setProgress(saved.progress ?? null)
        restored = true
      }
    } catch { /* ignore */ }
    if (!restored) setMessages([{ role: 'assistant', content: openingFor(getAcquisition()?.intent ?? null) }])
    track('onboarding_started', {}, { dedupeKey: 'start' })

    // Now that the user is signed in, save why they came and anything they entered in the public salary check.
    // This never travels in a URL: it was held in this tab only and is deleted as soon as it is used.
    const acq = getAcquisition()
    const worth = takeWorthContext()
    const profile: Record<string, unknown> = {}
    if (acq?.intent) profile.acquisitionIntent = acq.intent
    if (acq?.source) profile.acquisitionSource = acq.source
    if (worth) {
      if (worth.title) profile.currentJobTitle = worth.title
      if (worth.location) profile.location = worth.location
      if (worth.salary) profile.currentSalaryUsd = worth.salary
    }
    if (Object.keys(profile).length > 0) {
      fetch('/api/career-profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profile }) }).catch(() => {})
    }
  }, [])

  useEffect(() => {
    if (messages.length === 0) return
    try { sessionStorage.setItem(STORE_KEY, JSON.stringify({ messages, complete, actions, progress })) } catch { /* ignore */ }
  }, [messages, complete, actions, progress])

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, loading])
  useEffect(() => { if (!loading) inputRef.current?.focus() }, [loading])

  async function send(text?: string) {
    const content = (text ?? input).trim()
    if (!content || loading || complete) return
    const userMsg: Message = { role: 'user', content }
    const updated = [...messages, userMsg]
    setMessages(updated)
    setInput('')
    setError('')
    setLoading(true)
    track('onboarding_response_submitted', { turn: updated.filter(m => m.role === 'user').length })

    try {
      const res = await fetch('/api/onboarding-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: updated, acquisition: { intent: getAcquisition()?.intent ?? null } }),
      })
      if (!res.ok) throw new Error('request failed')
      const data = await readStream(res)
      if (!data.content) throw new Error('empty')

      setMessages(prev => [...prev, { role: 'assistant', content: String(data.content) }])
      if (data.progress) setProgress(data.progress as { done: number; total: number })
      const profile = data.profile as { primaryGoal?: string } | undefined
      if (profile?.primaryGoal) track('career_goal_selected', { goal: profile.primaryGoal }, { dedupeKey: 'goal' })
      if (data.complete) {
        setComplete(true)
        setActions((data.actions as Action[]) ?? [])
        track('onboarding_completed', { turns: updated.filter(m => m.role === 'user').length })
        try { sessionStorage.removeItem('hayven_onboarding_draft') } catch { /* ignore */ }
      }
    } catch {
      // A failed turn is not added to the conversation. The message goes back in the box.
      setMessages(updated.slice(0, -1))
      setInput(content)
      setError("Sorry, that didn't go through. Your message is still here. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  async function skip() {
    track('onboarding_skipped', { turns: messages.filter(m => m.role === 'user').length })
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (user) await supabase.from('profiles').upsert({ id: user.id, onboarding_completed: true })
    } catch { /* ignore */ }
    try { sessionStorage.removeItem(STORE_KEY) } catch { /* ignore */ }
    // Skipping still respects why the visitor came (e.g. a resume visitor lands on the resume tool).
    router.push(safeInternalPath(destinationForIntent(getAcquisition()?.intent ?? null)))
  }

  function go(href: string) {
    try { sessionStorage.removeItem(STORE_KEY) } catch { /* ignore */ }
    track('recommended_action_clicked', { source: 'onboarding', destination: href.split('?')[0] })
    router.push(safeInternalPath(href))
  }

  function renderContent(text: string) {
    if (!text) return ''
    return text
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br />')
  }

  const pct = progress ? Math.round((progress.done / progress.total) * 100) : 0

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--color-background-secondary)', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '16px 24px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderBottom: '0.5px solid var(--color-border-tertiary)', background: '#fff' }}>
        <Image src="/logo.svg" alt="Hayven" width={190} height={52} style={{ objectFit: 'contain', maxWidth: '60vw', height: 'auto' }} priority />
      </div>

      {progress && (
        <div style={{ maxWidth: 680, width: '100%', margin: '0 auto', padding: '14px 20px 0' }} aria-label="Setup progress">
          <div style={{ height: 4, borderRadius: 4, background: '#e5e7eb', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${complete ? 100 : pct}%`, background: 'linear-gradient(90deg, #667eea, #764ba2)', transition: 'width 0.4s ease' }} />
          </div>
          <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginTop: 6 }}>
            {complete ? 'All set' : `${progress.done} of ${progress.total} details`}
          </div>
        </div>
      )}

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', maxWidth: 680, width: '100%', margin: '0 auto', padding: '0 20px' }}>
        <div style={{ flex: 1, overflowY: 'auto', padding: '24px 0 16px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {messages.map((msg, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start', alignItems: 'flex-end', gap: 8 }}>
              {msg.role === 'assistant' && (
                <div style={{ width: 32, height: 32, borderRadius: '50%', flexShrink: 0, background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Briefcase size={14} color="#fff" />
                </div>
              )}
              <div
                style={{
                  maxWidth: '78%',
                  background: msg.role === 'user' ? '#141414' : '#fff',
                  color: msg.role === 'user' ? '#fff' : 'var(--color-text-primary)',
                  borderRadius: msg.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                  padding: '12px 16px', fontSize: 14, lineHeight: 1.65,
                  border: msg.role === 'assistant' ? '0.5px solid var(--color-border-tertiary)' : 'none',
                  boxShadow: msg.role === 'assistant' ? '0 1px 4px rgba(0,0,0,0.06)' : 'none',
                }}
                dangerouslySetInnerHTML={{ __html: renderContent(msg.content) }}
              />
            </div>
          ))}

          {loading && (
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
              <div style={{ width: 32, height: 32, borderRadius: '50%', flexShrink: 0, background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Briefcase size={14} color="#fff" />
              </div>
              <div style={{ background: '#fff', border: '0.5px solid var(--color-border-tertiary)', borderRadius: '18px 18px 18px 4px', padding: '12px 18px', display: 'flex', gap: 4, alignItems: 'center' }}>
                {[0, 1, 2].map(n => (
                  <div key={n} style={{ width: 6, height: 6, borderRadius: '50%', background: '#c4b5fd', animation: 'pulse 1.2s ease-in-out infinite', animationDelay: `${n * 0.2}s` }} />
                ))}
              </div>
            </div>
          )}

          {/* The specific next steps for this user. Never a generic "Let's get started". */}
          {complete && !loading && actions.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, paddingTop: 4 }}>
              {actions.map((a, i) => (
                <button
                  key={a.label}
                  onClick={() => go(a.href)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8, minHeight: 44,
                    background: i === 0 ? '#141414' : '#fff', color: i === 0 ? '#fff' : 'var(--color-text-primary)',
                    border: i === 0 ? 'none' : '0.5px solid var(--color-border-secondary)',
                    borderRadius: 10, padding: '11px 18px', fontSize: 14, fontWeight: 600, cursor: 'pointer',
                  }}
                >
                  {a.label} {i === 0 && <ArrowRight size={15} />}
                </button>
              ))}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {!complete && (
          <div style={{ padding: '8px 0 24px' }}>
            {error && <div role="alert" style={{ fontSize: 12, color: '#dc2626', marginBottom: 8 }}>{error}</div>}
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', background: '#fff', border: '0.5px solid var(--color-border-tertiary)', borderRadius: 14, padding: '10px 12px', boxShadow: '0 1px 6px rgba(0,0,0,0.06)' }}>
              <textarea
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
                placeholder="Type your reply…"
                rows={1}
                aria-label="Your reply"
                style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', fontSize: 16, color: 'var(--color-text-primary)', resize: 'none', lineHeight: 1.5, paddingTop: 2, fontFamily: 'inherit' }}
              />
              <button
                onClick={() => send()}
                disabled={!input.trim() || loading}
                aria-label="Send"
                style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: '#fff', border: 'none', borderRadius: 9, width: 40, height: 40, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: !input.trim() || loading ? 0.4 : 1, flexShrink: 0 }}
              >
                <Send size={14} />
              </button>
            </div>
            <p style={{ fontSize: 12, color: 'var(--color-text-tertiary)', textAlign: 'center', marginTop: 10 }}>
              This takes a minute or less, and you can change any answer later in Account.{' '}
              <button onClick={skip} style={{ background: 'none', border: 'none', color: 'var(--color-text-secondary)', fontSize: 12, cursor: 'pointer', textDecoration: 'underline', padding: '8px 4px', minHeight: 36 }}>Skip for now</button>
            </p>
          </div>
        )}
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 0.3; transform: scale(0.8); }
          50% { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </div>
  )
}
