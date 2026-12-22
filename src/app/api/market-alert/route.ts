import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { getEntitlementContext, requirePro } from '@/lib/entitlements/server'
import { allowRequest } from '@/lib/rate-limit'

export const maxDuration = 60

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const REFRESH_HOURS = 168 // 7 days

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!allowRequest(`market-alert:${user.id}`, 6, 60_000)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
    }
    const ctx = await getEntitlementContext(user.id)
    const gate = await requirePro(ctx, 'negotiation_tools')
    if (!gate.ok) return NextResponse.json({ error: 'paywall', feature: 'negotiation_tools', reason: gate.reason }, { status: 403 })

    const { data: profile } = await supabase
      .from('profiles')
      .select('onboarding_role, market_alert, market_alert_role, market_alert_updated_at')
      .eq('id', user.id)
      .single()

    const role = profile?.onboarding_role || ''
    if (!role) return NextResponse.json({ alert: null })

    // Return cached alert if fresh and role hasn't changed
    if (profile?.market_alert && profile?.market_alert_role === role && profile?.market_alert_updated_at) {
      const age = Date.now() - new Date(profile.market_alert_updated_at).getTime()
      if (age < REFRESH_HOURS * 3600 * 1000) {
        return NextResponse.json({ alert: profile.market_alert, role, cached: true })
      }
    }

    const stream = new ReadableStream({
      async start(controller) {
        try {
          let fullText = ''
          const anthropicStream = await client.messages.stream({
            model: 'claude-sonnet-4-6',
            max_tokens: 200,
            messages: [{
              role: 'user',
              content: `Write a 2-sentence market insight for a ${role}. Include one specific salary trend or demand signal happening right now. Be specific, not generic. Sound like a recruiter sharing real intel, not a report. No headers, no bullets.`,
            }],
          })
          for await (const chunk of anthropicStream) {
            if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
              fullText += chunk.delta.text
              controller.enqueue(new TextEncoder().encode(' '))
            }
          }
          const alert = fullText.trim()

          const service = createServiceClient()
          await service.from('profiles').update({
            market_alert: alert,
            market_alert_role: role,
            market_alert_updated_at: new Date().toISOString(),
          }).eq('id', user.id)

          controller.enqueue(new TextEncoder().encode('\n\nRESULT:' + JSON.stringify({ alert, role })))
          controller.close()
        } catch (err) {
          console.error('[market-alert] error:', err)
          controller.enqueue(new TextEncoder().encode('\n\nERROR:Failed'))
          controller.close()
        }
      }
    })
    return new Response(stream, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
    })
  } catch (err) {
    console.error('[market-alert]', err)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}
