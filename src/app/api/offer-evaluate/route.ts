import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { saveToolResult } from '@/lib/tool-results'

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

    const body = await req.json()
    const { role, baseSalary, bonus, equity, location, stage } = body

    const prompt = `You are a compensation expert. Return ONLY valid JSON.

Offer details:
- Role: ${role}
- Base salary: $${baseSalary}
- Annual bonus: $${bonus || 0}
- Equity (4yr estimated): $${equity || 0}
- Location: ${location}
- Company stage: ${stage}

Return this exact JSON (score 0-100, verdict one of: "below market"|"at market"|"above market"):
{
  "score": 72,
  "verdict": "below market",
  "totalComp4yr": 520000,
  "marketMedian": 145000,
  "gap": 15000,
  "analysis": "2-3 sentence analysis of this offer",
  "negotiate": ["specific thing 1 to negotiate", "specific thing 2", "specific thing 3"]
}`

    const stream = new ReadableStream({
      async start(controller) {
        try {
          let fullText = ''
          const anthropicStream = await getClient().messages.stream({
            model: 'claude-sonnet-4-6',
            max_tokens: 600,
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
          trackUsage('offer-evaluate')
          await saveToolResult(user.id, 'offer', `${role} offer in ${location}: ${parsed.verdict}, score ${parsed.score}/100, gap $${parsed.gap?.toLocaleString() ?? 0}.`, { ...parsed, role, location, stage })
          controller.enqueue(new TextEncoder().encode('\n\nRESULT:' + JSON.stringify(parsed)))
          controller.close()
        } catch (err) {
          console.error('[offer-evaluate] error:', err)
          controller.enqueue(new TextEncoder().encode('\n\nERROR:Evaluation failed'))
          controller.close()
        }
      }
    })
    return new Response(stream, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
    })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Evaluation failed' }, { status: 500 })
  }
}
