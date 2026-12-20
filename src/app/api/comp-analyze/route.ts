import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { getUserProfile, formatProfileContext } from '@/lib/profile-context'
import { createClient } from '@/lib/supabase/server'
import { bindUsageRequestId, canUseFeature, getEntitlementContext, paywallResponseBody, recordSuccessfulUsage } from '@/lib/entitlements/server'
import { saveToolResult } from '@/lib/tool-results'

export const maxDuration = 60

function getClient() { return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }) }

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const ctx = await getEntitlementContext(user.id)
    const decision = await canUseFeature(ctx, 'calculator_comp')
    if (!decision.allowed) return NextResponse.json(paywallResponseBody('calculator_comp', decision), { status: 403 })
    const isPro = ctx.plan === 'pro'

    const body = await req.json().catch(() => ({}))
    const { role, experience, location, companySize, industry } = body
    // Invalid submissions are rejected before anything is charged.
    if (typeof role !== 'string' || !role.trim()) {
      return NextResponse.json({ error: 'invalid_input', message: 'Add a job title to continue.' }, { status: 400 })
    }
    const requestId = typeof body.requestId === 'string' ? body.requestId.slice(0, 80) : undefined

    const profile = await getUserProfile().catch(() => null)
    const profileContext = formatProfileContext(profile)
    const contextBlock = profileContext ? `\n\n${profileContext}\n` : ''

    const prompt = `You are a compensation data expert. Return ONLY valid JSON, no markdown, no explanation.${contextBlock}
Role: ${role}
Experience: ${experience}
Location: ${location}
Company size: ${companySize}
Industry: ${industry}

Return this exact JSON structure with realistic US compensation data (salary in USD integers):
{
  "p25": 95000,
  "p50": 120000,
  "p75": 145000,
  "p90": 175000,
  "insight": "2 sentence market insight about this role/location combo",
  "tip": "1 specific negotiation tip for this exact role and location",
  "recommendedTarget": 130000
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
          if (typeof parsed.p25 !== 'number' || typeof parsed.p50 !== 'number' || typeof parsed.p75 !== 'number' || typeof parsed.p90 !== 'number') {
            throw new Error('incomplete result')
          }
          const recorded = await recordSuccessfulUsage(ctx, 'calculator_comp', {
            requestId: bindUsageRequestId(requestId, { role, experience, location, companySize, industry }),
          })
          if (!recorded.ok) {
            controller.enqueue(new TextEncoder().encode('\n\nPAYWALL:' + JSON.stringify(paywallResponseBody('calculator_comp', { reason: 'advanced_calculator_locked', used: recorded.used, limit: recorded.limit, remaining: 0 }))))
            controller.close()
            return
          }
          await saveToolResult(user.id, 'compensation', `${role} in ${location}: p50 $${parsed.p50?.toLocaleString()}, recommended target $${parsed.recommendedTarget?.toLocaleString()}.`, { ...parsed, role, location, experience })
          // Free: the percentile numbers. Pro adds the written insight, negotiation tip and recommended target.
          const remaining = isPro || recorded.limit === null ? null : Math.max(0, recorded.limit - recorded.used)
          const out = isPro
            ? { ...parsed, remaining }
            : { p25: parsed.p25, p50: parsed.p50, p75: parsed.p75, p90: parsed.p90, locked: true, remaining }
          controller.enqueue(new TextEncoder().encode('\n\nRESULT:' + JSON.stringify(out)))
          controller.close()
        } catch (err) {
          console.error('[comp-analyze] error:', err)
          controller.enqueue(new TextEncoder().encode('\n\nERROR:Analysis failed. You have not been charged — please try again.'))
          controller.close()
        }
      }
    })
    return new Response(stream, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
    })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Analysis failed' }, { status: 500 })
  }
}
