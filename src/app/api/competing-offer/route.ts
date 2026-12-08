import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'

export const maxDuration = 60

function getClient() { return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }) }

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const { data: profile } = await supabase.from('profiles').select('plan').eq('id', user.id).single()
    if (profile?.plan !== 'elite' && profile?.plan !== 'pro') return NextResponse.json({ error: 'elite_required' }, { status: 403 })

    const { currentRole, currentSalary, competingOffer, competingCompany, preferCurrent, currentManager, timeline } = await req.json()

    const prompt = `You are an expert salary negotiation coach. Return ONLY valid JSON.

Situation:
- Current role: ${currentRole} at ${currentSalary}
- Competing offer: ${competingOffer} from ${competingCompany}
- Decision deadline: ${timeline || 'not specified'}
- Preference: ${preferCurrent === 'yes' ? 'Would prefer to stay if current company matches' : preferCurrent === 'no' ? 'Ready to leave either way' : 'Depends on the counter'}
- Manager relationship: ${currentManager}

Return this JSON:
{
  "leverage": "2-3 sentence analysis of how much real leverage they have and why",
  "strategy": "The specific recommended approach — whether to reveal the offer or not, when, and how aggressively to push",
  "risks": ["Specific risk 1", "Specific risk 2", "Specific risk 3"],
  "script": "A word-for-word script for the conversation with their manager. Should feel natural, not confrontational. Include how to open, how to present the situation, how to make the ask, and 2 responses to likely pushback. 250-300 words.",
  "emailTemplate": "An alternative email approach if they prefer to do this in writing. Include subject line. Professional and warm.",
  "likelyOutcome": "Honest assessment of what will likely happen and what a win looks like in this specific situation"
}`

    const stream = new ReadableStream({
      async start(controller) {
        try {
          let fullText = ''
          const anthropicStream = await getClient().messages.stream({
            model: 'claude-sonnet-4-6',
            max_tokens: 1500,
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
          controller.enqueue(new TextEncoder().encode('\n\nRESULT:' + JSON.stringify(JSON.parse(match[0]))))
          controller.close()
        } catch (err) {
          console.error('[competing-offer] error:', err)
          controller.enqueue(new TextEncoder().encode('\n\nERROR:Generation failed'))
          controller.close()
        }
      }
    })
    return new Response(stream, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
    })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Generation failed' }, { status: 500 })
  }
}
