import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export const maxDuration = 60

function getClient() { return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }) }

async function trackUsage(feature: string) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const period = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
    const svc = createServiceClient()
    const { data } = await svc.from('usage_tracking').select('count').eq('user_id', user.id).eq('feature', feature).eq('period', period).single()
    await svc.from('usage_tracking').upsert({ user_id: user.id, feature, period, count: (data?.count ?? 0) + 1 }, { onConflict: 'user_id,feature,period' })
  } catch {}
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: profileData } = await supabase.from('profiles').select('plan').eq('id', user.id).single()
    if (!['pro', 'elite'].includes((profileData?.plan ?? '').toLowerCase())) return NextResponse.json({ error: 'Pro subscription required' }, { status: 403 })

    const { negotiationType, currentOffer, target, leverage } = await req.json()

    const prompt = `You are a salary negotiation expert. Return ONLY valid JSON.

Situation:
- Negotiating: ${negotiationType}
- Current offer/salary: $${currentOffer}
- Target: $${target}
- Leverage: ${leverage}

Return a 5-6 step personalized negotiation playbook as JSON:
{
  "steps": [
    {
      "title": "Step title",
      "body": "2-3 sentences of specific instruction including exact language to use in quotes"
    }
  ]
}`

    const stream = new ReadableStream({
      async start(controller) {
        try {
          let fullText = ''
          const anthropicStream = await getClient().messages.stream({
            model: 'claude-sonnet-4-6',
            max_tokens: 1000,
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
          trackUsage('playbook')
          controller.enqueue(new TextEncoder().encode('\n\nRESULT:' + JSON.stringify(JSON.parse(match[0]))))
          controller.close()
        } catch (err) {
          console.error('[playbook] error:', err)
          controller.enqueue(new TextEncoder().encode('\n\nERROR:Playbook generation failed'))
          controller.close()
        }
      }
    })
    return new Response(stream, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
    })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Playbook generation failed' }, { status: 500 })
  }
}
