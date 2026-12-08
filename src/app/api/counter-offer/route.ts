import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { getUserProfile, formatProfileContext } from '@/lib/profile-context'
import { saveToolResult } from '@/lib/tool-results'

export const maxDuration = 60

function getClient() { return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }) }

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: profileData } = await supabase.from('profiles').select('plan').eq('id', user.id).single()
    if (!['pro', 'elite'].includes((profileData?.plan ?? '').toLowerCase())) return NextResponse.json({ error: 'Pro subscription required' }, { status: 403 })

    const { role, company, offer, counter, leverage } = await req.json()

    const profile = await getUserProfile().catch(() => null)
    const profileContext = formatProfileContext(profile)
    const contextBlock = profileContext ? `\n\n${profileContext}\n` : ''

    const prompt = `You are a salary negotiation expert. Return ONLY valid JSON.${contextBlock}
Counter-offer details:
- Role: ${role}
- Company: ${company}
- Their offer: $${offer}
- My counter: $${counter}
- Context/leverage: ${leverage}

Return this JSON:
{
  "email": "Full professional email text (no JSON escaping needed, use \\n for newlines). Subject line on first line starting with Subject:. Then blank line, then body.",
  "script": "Verbal script for the phone call conversation, 3-4 sentences of what to actually say",
  "tip": "One specific delivery tip for this situation"
}`

    const stream = new ReadableStream({
      async start(controller) {
        try {
          let fullText = ''
          const anthropicStream = await getClient().messages.stream({
            model: 'claude-sonnet-4-6',
            max_tokens: 1200,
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
          await saveToolResult(user.id, 'counter_offer', `Counter offer for ${role} at ${company}: their offer $${offer}, counter $${counter}.`, { ...parsed, role, company, offer, counter })
          controller.enqueue(new TextEncoder().encode('\n\nRESULT:' + JSON.stringify(parsed)))
          controller.close()
        } catch (err) {
          console.error('[counter-offer] error:', err)
          controller.enqueue(new TextEncoder().encode('\n\nERROR:Builder failed'))
          controller.close()
        }
      }
    })
    return new Response(stream, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
    })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Builder failed' }, { status: 500 })
  }
}
