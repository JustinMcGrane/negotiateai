import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { getUserProfile, formatProfileContext } from '@/lib/profile-context'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/server'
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
    const isPro = ['pro', 'elite'].includes((profileData?.plan ?? '').toLowerCase())
    if (!isPro) return NextResponse.json({ error: 'Pro subscription required' }, { status: 403 })

    const body = await req.json()
    const { role, experience, location, companySize, industry } = body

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
          trackUsage('comp-analyze')
          await saveToolResult(user.id, 'compensation', `${role} in ${location}: p50 $${parsed.p50?.toLocaleString()}, recommended target $${parsed.recommendedTarget?.toLocaleString()}.`, { ...parsed, role, location, experience })
          controller.enqueue(new TextEncoder().encode('\n\nRESULT:' + JSON.stringify(parsed)))
          controller.close()
        } catch (err) {
          console.error('[comp-analyze] error:', err)
          controller.enqueue(new TextEncoder().encode('\n\nERROR:Analysis failed'))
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
