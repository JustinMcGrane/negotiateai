import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'

export const maxDuration = 60

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const rateLimit = new Map<string, { count: number; reset: number }>()

const dailyLimit = new Map<string, { count: number; reset: number }>()

function checkDailyLimit(ip: string): boolean {
  const now = Date.now()
  const window = 24 * 60 * 60 * 1000
  const limit = 20
  const entry = dailyLimit.get(ip)
  if (!entry || now > entry.reset) {
    dailyLimit.set(ip, { count: 1, reset: now + window })
    return true
  }
  if (entry.count >= limit) return false
  entry.count++
  return true
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now()
  const window = 60_000
  const limit = 5
  const entry = rateLimit.get(ip)
  if (!entry || now > entry.reset) {
    rateLimit.set(ip, { count: 1, reset: now + window })
    return true
  }
  if (entry.count >= limit) return false
  entry.count++
  return true
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'unknown'
  if (!checkRateLimit(ip)) {
    return NextResponse.json({ error: 'Too many requests. Please wait a minute.' }, { status: 429 })
  }
  if (!checkDailyLimit(ip)) {
    return NextResponse.json({ error: 'Daily limit reached. Create a free account to continue.' }, { status: 429 })
  }
  try {
    const { title, location, salary } = await req.json()

    if (!title || !salary) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const stream = new ReadableStream({
      async start(controller) {
        try {
          let fullText = ''
          const anthropicStream = await client.messages.stream({
            model: 'claude-sonnet-4-6',
            max_tokens: 400,
            system: `You are Sarah, a sharp and direct AI career coach who specializes in salary negotiation. You have access to aggregated compensation data from across the market, including verified offer data, job postings, and self-reported salaries.

When given a job title, location, and current salary, respond with a JSON object in this exact shape:
{
  "message": "2-3 sentence conversational response from Sarah — be direct and specific. If they're underpaid, tell them clearly and make it feel urgent. If they're at or above market, acknowledge it but point out there's still room to negotiate. Always end with a hook that makes them want to take action.",
  "underpaid_by": number (positive = underpaid, negative = above market, 0 = at market),
  "market_median": number,
  "market_range": { "min": number, "max": number },
  "percentile": number (0-100)
}

Be realistic and accurate. Use real market data patterns. Return only the JSON object, no extra text.`,
            messages: [{
              role: 'user',
              content: `Job title: ${title}\nLocation: ${location || 'United States'}\nCurrent salary: $${salary}`,
            }],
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
          console.error('[worth] error:', err)
          controller.enqueue(new TextEncoder().encode('\n\nERROR:Failed to analyze salary'))
          controller.close()
        }
      }
    })
    return new Response(stream, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
    })
  } catch (err) {
    console.error('[worth]', err)
    return NextResponse.json({ error: 'Failed to analyze salary' }, { status: 500 })
  }
}
