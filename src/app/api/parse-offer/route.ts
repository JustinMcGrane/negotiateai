import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { proGateResponse } from '@/lib/entitlements/server'

export const maxDuration = 60

function getClient() { return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }) }

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const gate = await proGateResponse(user.id, 'negotiation_tools')
    if (gate) return gate

    const { text } = await req.json()

    const prompt = `Extract compensation details from this offer letter text. Return ONLY valid JSON.

Text: """
${text}
"""

Return this JSON (use null for fields not found):
{
  "role": "Job title or null",
  "baseSalary": 120000,
  "bonus": 10000,
  "equity": "Description of equity or null",
  "startDate": "Start date string or null"
}`

    const stream = new ReadableStream({
      async start(controller) {
        try {
          let fullText = ''
          const anthropicStream = await getClient().messages.stream({
            model: 'claude-sonnet-4-6',
            max_tokens: 300,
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
          console.error('[parse-offer] error:', err)
          controller.enqueue(new TextEncoder().encode('\n\nERROR:Parse failed'))
          controller.close()
        }
      }
    })
    return new Response(stream, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
    })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Parse failed' }, { status: 500 })
  }
}
