import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { canUseFeature, getEntitlementContext, paywallResponseBody, recordSuccessfulUsage, requirePro } from '@/lib/entitlements/server'

export const maxDuration = 60

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
const enc = new TextEncoder()

type Msg = { role: 'user' | 'assistant'; content: string }

function validMessages(value: unknown): value is Msg[] {
  return Array.isArray(value) && value.length > 0 && value.length <= 40 &&
    value.every(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.length > 0 && m.content.length <= 6000)
}

// Practice turns for the interview coach (metered for free users) and the full negotiation simulator (Pro).
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    let body: { messages?: unknown; systemPrompt?: unknown; mode?: unknown; requestId?: unknown }
    try { body = await req.json() } catch { return NextResponse.json({ error: 'invalid_input' }, { status: 400 }) }
    const mode = body.mode === 'simulator' ? 'simulator' : 'interview'
    const ctx = await getEntitlementContext(user.id)

    // Read-only access check; nothing is charged until a valid reply exists.
    if (mode === 'simulator') {
      const gate = await requirePro(ctx, 'negotiation_tools')
      if (!gate.ok) return NextResponse.json({ error: 'paywall', feature: 'negotiation_tools', reason: gate.reason }, { status: 403 })
    }
    const feature = 'interview_practice' as const
    const decision = await canUseFeature(ctx, feature)
    if (mode === 'interview' && !decision.allowed) return NextResponse.json(paywallResponseBody(feature, decision), { status: 403 })

    if (!validMessages(body.messages) || typeof body.systemPrompt !== 'string' || body.systemPrompt.length > 4000) {
      return NextResponse.json({ error: 'invalid_input', message: 'Invalid request.' }, { status: 400 })
    }
    const messages = body.messages
    const systemPrompt = body.systemPrompt
    const requestId = typeof body.requestId === 'string' ? body.requestId.slice(0, 80) : undefined

    const stream = new ReadableStream({
      async start(controller) {
        try {
          let fullText = ''
          const anthropicStream = await client.messages.stream({
            model: 'claude-sonnet-4-6',
            max_tokens: 300,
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
          if (mode === 'interview') {
            const recorded = await recordSuccessfulUsage(ctx, feature, { requestId })
            if (!recorded.ok) {
              controller.enqueue(enc.encode('\n\nPAYWALL:' + JSON.stringify(paywallResponseBody(feature, { reason: 'interview_practice_limit_reached', used: recorded.used, limit: recorded.limit, remaining: 0 }))))
              controller.close()
              return
            }
            used = recorded.used
            limit = recorded.limit
          }
          const remaining = limit === null ? null : Math.max(0, limit - used)
          controller.enqueue(enc.encode('\n\nRESULT:' + JSON.stringify({ reply, used, limit, remaining, isPro: ctx.plan === 'pro' })))
          controller.close()
        } catch (err) {
          console.error('[negotiate] error:', err)
          // Nothing was charged on this path.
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
