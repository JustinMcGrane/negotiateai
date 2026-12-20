'use client'
import { useState, useRef, useEffect } from 'react'
import { ToolPage } from '@/components/negotiate/ToolPage'
import { Paywall } from '@/components/negotiate/Paywall'
import { useEntitlements } from '@/lib/entitlements/client'
import { readStream, readPaywall, PaywallError } from '@/lib/readStream'
import { track } from '@/lib/analytics'
import { Send } from 'lucide-react'

interface Message { role: 'user' | 'assistant'; content: string }

export default function InterviewCoach() {
  const [setup, setSetup] = useState({ role: '', target: '', stage: '' })
  const [started, setStarted] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [turn, setTurn] = useState(0)
  const [tips, setTips] = useState<string[]>([])
  const [initMsg, setInitMsg] = useState<Message | null>(null)
  const chatRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState('')
  const [showPaywall, setShowPaywall] = useState(false)
  const [sessionId, setSessionId] = useState('')
  const ent = useEntitlements()
  const isFree = ent.status === 'ready' && !ent.data.isPro
  // Free: one question and one feedback response. Pro: the full five-question session.
  const MAX_TURNS = isFree ? 1 : 5
  const practice = ent.status === 'ready' ? ent.data.features.interview_practice : undefined
  const locked = isFree && practice !== undefined && !practice.allowed

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight
  }, [messages, loading])

  const systemPrompt = `You are a recruiter conducting a real interview for a ${setup.role} role. The candidate's target salary range is ${setup.target}. Interview stage: ${setup.stage}.

For the first ${MAX_TURNS - 1} turns, ask realistic salary-related interview questions that recruiters actually ask. Be conversational. After the candidate's ${MAX_TURNS}th response, switch to coach mode: give 3 specific, actionable tips numbered 1-3 for how they handled salary questions in this conversation. Label this section clearly with "COACHING FEEDBACK:" on its own line.

Keep responses to 2-3 sentences. No stage directions. No quotes around your speech.`

  async function start() {
    if (!setup.role || !setup.target || !setup.stage) return
    if (locked) { setShowPaywall(true); return }
    setError('')
    setStarted(true)
    setLoading(true)
    const nextSession = crypto.randomUUID()
    setSessionId(nextSession)
    track('premium_feature_clicked', { feature: 'interview_practice', source: 'interview_coach' }, { dedupeKey: 'start' })
    try {
      const res = await fetch('/api/negotiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [{ role: 'user', content: 'Start the interview.' }], systemPrompt, mode: 'interview', sessionId: nextSession }),
      })
      const pw = await readPaywall(res)
      if (pw) { setStarted(false); setShowPaywall(true); return }
      if (!res.ok) throw new Error('request failed')
      const data = await readStream(res)
      const firstMsg: Message = { role: 'assistant', content: String(data.reply ?? '') }
      setInitMsg(firstMsg)
      setMessages([firstMsg])
      setTurn(0)
      ent.refresh()
    } catch (err) {
      setStarted(false)
      if (err instanceof PaywallError) { setShowPaywall(true); return }
      setError(err instanceof Error && err.message.includes('not been charged') ? err.message : 'Something went wrong. You have not been charged — please try again.')
    } finally {
      setLoading(false)
    }
  }

  async function send() {
    if (!input.trim() || loading) return
    const answer = input
    const userMsg: Message = { role: 'user', content: answer }
    const next = [...messages, userMsg]
    setMessages(next)
    setInput('')
    setLoading(true)
    setError('')

    const newTurn = turn + 1
    const isLast = newTurn >= MAX_TURNS

    // Build messages for API: skip the initial assistant greeting, start with user messages
    const apiMessages = next
      .filter((m) => m !== initMsg)
      .map((m) => ({ role: m.role, content: m.content }))

    // Ensure starts with user message
    const firstUserIdx = apiMessages.findIndex((m) => m.role === 'user')
    const trimmed = firstUserIdx >= 0 ? apiMessages.slice(firstUserIdx) : apiMessages

    // A failed turn puts the user's answer back in the box so nothing they wrote is lost.
    const restore = () => { setMessages(messages); setInput(answer) }

    try {
      const res = await fetch('/api/negotiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: trimmed, systemPrompt: systemPrompt + (isLast ? '\n\nThis is the final turn. Now give COACHING FEEDBACK: with 3 numbered tips.' : ''), mode: 'interview', sessionId }),
      })
      const pw = await readPaywall(res)
      if (pw) { restore(); setShowPaywall(true); return }
      if (!res.ok) throw new Error('request failed')
      const data = await readStream(res)
      const reply = String(data.reply ?? '')
      const withReply = [...next, { role: 'assistant' as const, content: reply }]
      setMessages(withReply)

      if (isLast && reply.includes('COACHING FEEDBACK:')) {
        const parts = reply.split('COACHING FEEDBACK:')
        const tipLines = parts[1]?.match(/\d+\..+/g) || []
        setTips(tipLines.map((t) => t.replace(/^\d+\.\s*/, '')))
      }

      setTurn(newTurn)
      if (isLast) track('first_value_received', { feature: 'interview_practice' }, { dedupeKey: 'first_value' })
      ent.refresh()
    } catch (err) {
      restore()
      if (err instanceof PaywallError) { setShowPaywall(true); return }
      setError(err instanceof Error && err.message.includes('not been charged') ? err.message : 'Something went wrong. You have not been charged — please try again.')
    } finally {
      setLoading(false)
    }
  }

  const inp: React.CSSProperties = { height: 40, border: '0.5px solid var(--color-border-secondary)', borderRadius: 8, padding: '0 12px', fontSize: 13, background: '#fff', width: '100%' }
  const lbl: React.CSSProperties = { fontSize: 11, color: 'var(--color-text-tertiary)', marginBottom: 4 }

  if (!started) return (
    <ToolPage title="Interview salary coach" desc="Practice answering salary questions with an AI interviewer, then get specific coaching feedback.">
      {showPaywall && (
        <Paywall reason="interview_practice_limit_reached" source="interview_coach" returnPath="/tools/interview-coach" onClose={() => setShowPaywall(false)}
          context={{ trialDays: ent.status === 'ready' ? ent.data.trialDays : 0 }} />
      )}
      {isFree && (
        <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '0 0 16px', lineHeight: 1.6 }}>
          {locked
            ? 'You have used your free practice question and feedback.'
            : 'Free: one practice question and one personalized feedback response. Pro unlocks the full five-question session.'}
        </p>
      )}
      {error && <div role="alert" style={{ fontSize: 13, color: '#dc2626', marginBottom: 12 }}>{error}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 14, marginBottom: 20 }}>
        <div><div style={lbl}>ROLE</div><input style={inp} placeholder="Product Manager" value={setup.role} onChange={(e) => setSetup({ ...setup, role: e.target.value })} /></div>
        <div><div style={lbl}>TARGET RANGE</div><input style={inp} placeholder="$130K–$150K" value={setup.target} onChange={(e) => setSetup({ ...setup, target: e.target.value })} /></div>
        <div>
          <div style={lbl}>INTERVIEW STAGE</div>
          <select style={inp} value={setup.stage} onChange={(e) => setSetup({ ...setup, stage: e.target.value })}>
            <option value="">Select</option>
            {['Initial recruiter screen', 'Hiring manager interview', 'Final round', 'Post-offer negotiation'].map((o) => <option key={o}>{o}</option>)}
          </select>
        </div>
      </div>
      <button onClick={start} disabled={!locked && (!setup.role || !setup.target || !setup.stage)} style={{ height: 38, padding: '0 20px', background: '#141414', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, opacity: (!locked && (!setup.role || !setup.target || !setup.stage)) ? 0.4 : 1 }}>
        {locked ? 'Keep practicing — see Pro' : 'Start coaching session →'}
      </button>
    </ToolPage>
  )

  return (
    <div style={{ padding: '24px 32px 80px', maxWidth: 700 }}>
      {showPaywall && (
        <Paywall reason="interview_practice_limit_reached" source="interview_coach" returnPath="/tools/interview-coach" onClose={() => setShowPaywall(false)}
          context={{ trialDays: ent.status === 'ready' ? ent.data.trialDays : 0 }} />
      )}
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ fontSize: 18, fontWeight: 500 }}>Interview salary coach</h1>
        <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>{isFree ? 'Free practice' : `Question ${Math.min(turn + 1, MAX_TURNS)} of ${MAX_TURNS}`} · {setup.role} · {setup.stage}</p>
      </div>

      <div ref={chatRef} style={{ minHeight: 300, maxHeight: 480, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16, padding: 16, background: 'var(--color-background-secondary)', borderRadius: 12 }}>
        {messages.map((m, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
            <div style={{
              maxWidth: '80%', padding: '10px 14px', borderRadius: 10,
              background: m.role === 'user' ? '#141414' : '#fff',
              color: m.role === 'user' ? '#fff' : 'var(--color-text-primary)',
              fontSize: 13, lineHeight: 1.6,
              border: m.role === 'assistant' ? '0.5px solid var(--color-border-tertiary)' : 'none',
            }}>
              {m.content}
            </div>
          </div>
        ))}
        {loading && <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)', fontStyle: 'italic' }}>Thinking…</div>}
      </div>

      {turn >= MAX_TURNS && (
        <div style={{ marginBottom: 16, background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)', border: '1px solid rgba(102,126,234,0.3)', borderRadius: 10, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981', flexShrink: 0 }} />
          <div style={{ fontSize: 13, fontWeight: 600, color: '#fff' }}>Session complete — your coaching feedback is below.</div>
        </div>
      )}

      {tips.length > 0 && (
        <div style={{ marginBottom: 16, border: '0.5px solid rgba(15,110,86,0.3)', borderRadius: 10, padding: 16, background: '#F0FBF7' }}>
          <div style={{ fontSize: 11, color: 'var(--color-success)', marginBottom: 10 }}>COACHING FEEDBACK</div>
          {tips.map((tip, i) => (
            <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 8 }}>
              <div style={{ width: 20, height: 20, background: 'var(--color-success)', color: '#fff', borderRadius: 4, fontSize: 11, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{i + 1}</div>
              <div style={{ fontSize: 13, lineHeight: 1.6 }}>{tip}</div>
            </div>
          ))}
        </div>
      )}

      {error && <div role="alert" style={{ fontSize: 13, color: '#dc2626', marginBottom: 10 }}>{error}</div>}

      {turn >= MAX_TURNS && isFree && (
        <div style={{ marginBottom: 16, padding: '16px 18px', border: '0.5px solid var(--color-border-tertiary)', borderRadius: 10, background: 'var(--color-background-secondary)' }}>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>Keep practicing.</div>
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.6, marginBottom: 12 }}>That was your free practice question and feedback. Pro unlocks full five-question sessions with detailed feedback.</div>
          <button onClick={() => setShowPaywall(true)} style={{ minHeight: 44, background: 'linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 18px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
            Unlock unlimited practice — $20/month
          </button>
        </div>
      )}

      {turn < MAX_TURNS && (
        <div style={{ display: 'flex', gap: 8 }}>
          <input style={{ flex: 1, height: 40, border: '0.5px solid var(--color-border-secondary)', borderRadius: 8, padding: '0 12px', fontSize: 13, background: '#fff' }} placeholder="Your answer…" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); send() } }} disabled={loading} />
          <button onClick={send} disabled={loading || !input.trim()} style={{ width: 40, height: 40, background: '#141414', color: '#fff', border: 'none', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Send size={15} />
          </button>
        </div>
      )}
    </div>
  )
}
