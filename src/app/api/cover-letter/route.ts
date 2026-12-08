import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { checkAndIncrementUsage } from '@/lib/usage'
import { saveToolResult } from '@/lib/tool-results'

export const maxDuration = 60

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('plan')
      .eq('id', user.id)
      .single()

    const isPro = profile?.plan === 'pro' || profile?.plan === 'elite'
    const usage = await checkAndIncrementUsage(user.id, 'cover-letter', isPro)

    if (!usage.allowed) {
      return NextResponse.json({
        error: 'limit_reached',
        message: `Pro subscription required. Sign up free at gethayven.com/signup`,
        used: usage.used,
        limit: usage.limit,
      }, { status: 429 })
    }

    const { jobTitle, company, jobDesc, resume, tone } = await req.json()

    const toneGuide = {
      professional: 'formal, polished, and confident — like a seasoned executive',
      warm: 'personable, genuine, and enthusiastic — like someone who truly cares about the company mission',
      bold: 'direct, punchy, and memorable — the candidate who stands out',
    }[tone as string] || 'professional'

    const prompt = `Write a compelling cover letter for this application.

Role: ${jobTitle} at ${company}
Tone: ${toneGuide}
${jobDesc ? `\nJob Description:\n${jobDesc}` : ''}
${resume ? `\nCandidate Background:\n${resume}` : ''}

Instructions:
- 3-4 paragraphs, no more than 400 words
- Opening hook that isn't "I am writing to apply..."
- Second paragraph: specific value the candidate brings (use details from the job description and background if provided)
- Third paragraph: why THIS company specifically (research-informed, not generic)
- Closing: confident call to action
- Do NOT include placeholder text in brackets — write it as a complete, ready-to-send letter
- Sign off as [Your Name]

Return only the letter text, no additional commentary.`

    const stream = new ReadableStream({
      async start(controller) {
        try {
          let fullText = ''
          const anthropicStream = await client.messages.stream({
            model: 'claude-sonnet-4-6',
            max_tokens: 1024,
            messages: [{ role: 'user', content: prompt }],
          })
          for await (const chunk of anthropicStream) {
            if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
              fullText += chunk.delta.text
              controller.enqueue(new TextEncoder().encode(' '))
            }
          }
          await saveToolResult(user.id, 'cover_letter', `Cover letter for ${jobTitle} at ${company}.`, { jobTitle, company, tone, letter: fullText.slice(0, 500) })
          controller.enqueue(new TextEncoder().encode('\n\nRESULT:' + JSON.stringify({ letter: fullText, used: usage.used, limit: usage.limit })))
          controller.close()
        } catch (err) {
          console.error('[cover-letter] error:', err)
          controller.enqueue(new TextEncoder().encode('\n\nERROR:Generation failed'))
          controller.close()
        }
      }
    })
    return new Response(stream, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
    })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Generation failed' }, { status: 500 })
  }
}
