import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { canUseFeature, getEntitlementContext, paywallResponseBody, recordSuccessfulUsage, requirePro } from '@/lib/entitlements/server'
import { FEATURES, getAllowance, periodKey } from '@/lib/entitlements/policy'
import { allowRequest } from '@/lib/rate-limit'

export const maxDuration = 60

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
const enc = new TextEncoder()

type Msg = { role: 'user' | 'assistant'; content: string }

function validMessages(value: unknown): value is Msg[] {
  return Array.isArray(value) && value.length > 0 && value.length <= 40 &&
    value.every(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.length > 0 && m.content.length <= 6000)
}

async function sessionAlreadyCharged(userId: string, sessionId: string): Promise<boolean> {
  const svc = createServiceClient()
  const { data, error } = await svc
    .from('usage_events')
    .select('id')
    .eq('user_id', userId)
    .eq('feature', FEATURES.interview_practice.usageKey)
    .eq('request_id', `session:${sessionId}`)
    .maybeSingle()
  if (error) return false
  return !!data
}

// Practice turns for the interview coach (metered for free users) and the full negotiation simulator (Pro).
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    let body: { messages?: unknown; systemPrompt?: unknown; mode?: unknown; sessionId?: unknown }
    try { body = await req.json() } catch { return NextResponse.json({ error: 'invalid_input' }, { status: 400 }) }
    const mode = body.mode === 'simulator' ? 'simulator' : body.mode === 'interview' ? 'interview' : 'followup'
    const ctx = await getEntitlementContext(user.id)

    if (mode === 'followup') {
      if (!allowRequest(`followup:${user.id}`, 30, 60_000)) {
        return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
      }
    }

    if (mode === 'simulator') {
      const gate = await requirePro(ctx, 'negotiation_tools')
      if (!gate.ok) return NextResponse.json({ error: 'paywall', feature: 'negotiation_tools', reason: gate.reason }, { status: 403 })
    }

    const feature = 'interview_practice' as const
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.slice(0, 80) : ''
    let continuation = false
    if (mode === 'interview') {
      if (!sessionId) return NextResponse.json({ error: 'invalid_input', message: 'Missing session.' }, { status: 400 })
      continuation = await sessionAlreadyCharged(user.id, sessionId)
      if (!continuation) {
        const decision = await canUseFeature(ctx, feature)
        if (!decision.allowed) return NextResponse.json(paywallResponseBody(feature, decision), { status: 403 })
      }
    }

    if (!validMessages(body.messages) || typeof body.systemPrompt !== 'string' || body.systemPrompt.length > 4000) {
      return NextResponse.json({ error: 'invalid_input', message: 'Invalid request.' }, { status: 400 })
    }
    const messages = body.messages
    const systemPrompt = body.systemPrompt

    const stream = new ReadableStream({
      async start(controller) {
        try {
          let fullText = ''
          const anthropicStream = await client.messages.stream({
            model: 'claude-sonnet-4-6',
            max_tokens: mode === 'followup' ? 200 : 300,
            system: systemPrompt,
            messages,
          })
          for await (const chunk of anthropicStream) {
            if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
              fullText += chunk.delta.text
              controller.enqueue(enc.encode(' '))
            }
          }
          const reply = fullText.trim()
          if (!reply) throw new Error('empty reply')

          let used = 0
          let limit: number | null = null
          if (mode === 'interview' && !continuation) {
            const recorded = await recordSuccessfulUsage(ctx, feature, { requestId: `session:${sessionId}` })
            if (!recorded.ok) {
              controller.enqueue(enc.encode('\n\nPAYWALL:' + JSON.stringify(paywallResponseBody(feature, { reason: 'interview_practice_limit_reached', used: recorded.used, limit: recorded.limit, remaining: 0 }))))
              controller.close()
              return
            }
            used = recorded.used
            limit = recorded.limit
          } else if (mode === 'interview') {
            const allowance = getAllowance(feature, ctx.legacy)
            limit = ctx.plan === 'pro' || !allowance ? null : allowance.limit
            void periodKey
          }
          const remaining = limit === null ? null : Math.max(0, limit - used)
          controller.enqueue(enc.encode('\n\nRESULT:' + JSON.stringify({ reply, used, limit, remaining, isPro: ctx.plan === 'pro' })))
          controller.close()
        } catch (err) {
          console.error('[negotiate] error:', err)
          controller.enqueue(enc.encode('\n\nERROR:Something went wrong. You have not been charged — please try again.'))
          controller.close()
        }
      },
    })
    return new Response(stream, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' } })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}
