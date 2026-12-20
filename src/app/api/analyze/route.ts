import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import Anthropic from '@anthropic-ai/sdk'
import { proGateResponse } from '@/lib/entitlements/server'

export const maxDuration = 60

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const gate = await proGateResponse(user.id, 'negotiation_tools')
    if (gate) return gate

    const { offerText } = await req.json()
    if (!offerText?.trim()) {
      return NextResponse.json({ error: 'No offer text provided' }, { status: 400 })
    }

    const stream = new ReadableStream({
      async start(controller) {
        try {
          let fullText = ''
          const anthropicStream = await client.messages.stream({
            model: 'claude-sonnet-4-6',
            max_tokens: 1200,
            system: `You are a senior compensation analyst. The user will paste raw offer details in plain text. Extract the information and return ONLY a valid JSON object with this exact structure:
{
  "score": number (0-10 offer strength score),
  "verdict": "below market" | "at market" | "above market",
  "role": string,
  "company": string,
  "location": string,
  "baseSalary": number,
  "marketMedian": number,
  "gap": number (marketMedian minus baseSalary — positive means underpaid),
  "totalComp4yr": number,
  "moneyLeftOnTable": number (realistic additional comp achievable through negotiation),
  "components": [
    {
      "title": "Market Rate Breakdown",
      "type": "market",
      "summary": string (2-3 sentences on how this offer compares to market),
      "dataPoints": [
        { "label": string, "value": string }
      ]
    },
    {
      "title": "Negotiation Playbook",
      "type": "negotiate",
      "summary": string (1-2 sentences framing the negotiation opportunity),
      "items": [
        { "lever": string, "script": string, "potential": string }
      ]
    },
    {
      "title": "Offer Strengths",
      "type": "strengths",
      "items": string[]
    },
    {
      "title": "Red Flags",
      "type": "redflags",
      "items": string[]
    }
  ]
}

For the negotiation playbook, each item should have: lever (what to push on), script (a one-line opener to use in the conversation), and potential (e.g. "+$10k base"). If no red flags exist, return an empty items array. If a value is not mentioned, estimate from role/location/company stage. Return only the JSON object.`,
            messages: [{ role: 'user', content: offerText }],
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
          console.error('[analyze] error:', err)
          controller.enqueue(new TextEncoder().encode('\n\nERROR:Analysis failed'))
          controller.close()
        }
      }
    })
    return new Response(stream, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
    })
  } catch (err) {
    console.error('[analyze]', err)
    return NextResponse.json({ error: 'Analysis failed' }, { status: 500 })
  }
}
