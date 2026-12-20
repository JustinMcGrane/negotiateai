import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { bindUsageRequestId, canUseFeature, getEntitlementContext, paywallResponseBody, recordSuccessfulUsage } from '@/lib/entitlements/server'

export const maxDuration = 60

function getClient() { return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }) }

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const ctx = await getEntitlementContext(user.id)
    const decision = await canUseFeature(ctx, 'calculator_equity')
    if (!decision.allowed) return NextResponse.json(paywallResponseBody('calculator_equity', decision), { status: 403 })
    const isPro = ctx.plan === 'pro'

    const body = await req.json().catch(() => ({}))
    const { type, amount, valuation, strikePrice, vestingSchedule, stage } = body
    // Invalid submissions are rejected before anything is charged.
    if (!type || !(Number(amount) > 0) || !(Number(valuation) > 0)) {
      return NextResponse.json({ error: 'invalid_input', message: 'Enter the grant amount and company valuation to continue.' }, { status: 400 })
    }
    const requestId = typeof body.requestId === 'string' ? body.requestId.slice(0, 80) : undefined

    const prompt = `You are a startup equity expert. Return ONLY valid JSON.

Equity details:
- Type: ${type}
- Grant amount: ${amount} shares/units
- Current company valuation: $${valuation}
- Strike price: $${strikePrice || 0}
- Vesting: ${vestingSchedule}
- Stage: ${stage}

Return this JSON (dollar values as integers):
{
  "conservative": 45000,
  "base": 180000,
  "optimistic": 720000,
  "likelihood": "15-25% chance of meaningful return",
  "insight": "2 sentence honest assessment of this equity package",
  "questions": ["Specific question to ask the company about equity 1", "Specific question 2"]
}`

    const stream = new ReadableStream({
      async start(controller) {
        try {
          let fullText = ''
          const anthropicStream = await getClient().messages.stream({
            model: 'claude-sonnet-4-6',
            max_tokens: 500,
            messages: [{ role: 'user', content: prompt }],
          })
          for await (const chunk of anthropicStream) {
            if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
              fullText += chunk.delta.text
              controller.enqueue(new TextEncoder().encode(' '))
            }
          }
          const match = fullText.match(/\{[\s\S]*\}/)
          if (!match) throw new Error('No JSON in response')
          const parsed = JSON.parse(match[0])
          if (typeof parsed.conservative !== 'number' || typeof parsed.base !== 'number' || typeof parsed.optimistic !== 'number') {
            throw new Error('incomplete result')
          }
          const recorded = await recordSuccessfulUsage(ctx, 'calculator_equity', {
            requestId: bindUsageRequestId(requestId, { type, amount, valuation, strikePrice, vestingSchedule, stage }),
          })
          if (!recorded.ok) {
            controller.enqueue(new TextEncoder().encode('\n\nPAYWALL:' + JSON.stringify(paywallResponseBody('calculator_equity', { reason: 'advanced_calculator_locked', used: recorded.used, limit: recorded.limit, remaining: 0 }))))
            controller.close()
            return
          }
          // Free: the three scenario values. Pro adds likelihood, written assessment and questions to ask.
          const remaining = isPro || recorded.limit === null ? null : Math.max(0, recorded.limit - recorded.used)
          const out = isPro
            ? { ...parsed, remaining }
            : { conservative: parsed.conservative, base: parsed.base, optimistic: parsed.optimistic, locked: true, remaining }
          controller.enqueue(new TextEncoder().encode('\n\nRESULT:' + JSON.stringify(out)))
          controller.close()
        } catch (err) {
          console.error('[equity-model] error:', err)
          controller.enqueue(new TextEncoder().encode('\n\nERROR:Modeling failed. You have not been charged — please try again.'))
          controller.close()
        }
      }
    })
    return new Response(stream, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
    })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Modeling failed' }, { status: 500 })
  }
}
