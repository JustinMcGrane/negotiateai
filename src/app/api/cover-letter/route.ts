import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { saveToolResult } from '@/lib/tool-results'
import { bindUsageRequestId, canUseFeature, getEntitlementContext, paywallResponseBody, recordSuccessfulUsage } from '@/lib/entitlements/server'
import { FACTUAL_ACCURACY_RULES } from '@/lib/resume-accuracy'

export const maxDuration = 60

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
const enc = new TextEncoder()

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    // Read-only check first: nothing is charged until a valid result exists.
    const ctx = await getEntitlementContext(user.id)
    const decision = await canUseFeature(ctx, 'cover_letter')
    if (!decision.allowed) return NextResponse.json(paywallResponseBody('cover_letter', decision), { status: 403 })
    const isPro = ctx.plan === 'pro'

    let body: Record<string, unknown>
    try { body = await req.json() } catch { return NextResponse.json({ error: 'invalid_input', message: 'Invalid request.' }, { status: 400 }) }
    const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
    const jobTitle = str(body.jobTitle, 120)
    const company = str(body.company, 120)
    const jobDesc = str(body.jobDesc, 4000)
    const resume = str(body.resume, 6000)
    const tone = str(body.tone, 20)
    const requestId = str(body.requestId, 80) || undefined
    if (!jobTitle || !company) {
      return NextResponse.json({ error: 'invalid_input', message: 'Add a job title and a company to continue.' }, { status: 400 })
    }

    const toneGuide = ({
      professional: 'formal, polished, and confident — like a seasoned executive',
      warm: 'personable, genuine, and enthusiastic — like someone who truly cares about the company mission',
      bold: 'direct, punchy, and memorable — the candidate who stands out',
    } as Record<string, string>)[tone] || 'professional'

    const context = `Role: ${jobTitle} at ${company}
Tone: ${toneGuide}
${jobDesc ? `\nJob Description:\n${jobDesc}` : ''}
${resume ? `\nCandidate Background:\n${resume}` : '\n(No candidate background was provided.)'}`

    const prompt = isPro
      ? `Write a compelling cover letter for this application.

${context}

${FACTUAL_ACCURACY_RULES}

Instructions:
- 3-4 paragraphs, no more than 400 words
- Opening hook that isn't "I am writing to apply..."
- Second paragraph: specific value the candidate brings, using ONLY details that appear in the candidate background or job description
- Third paragraph: why this role and company, based ONLY on the job description or what the user told you. Do not invent facts, products, or news about the company
- Closing: confident call to action
- If candidate background was not provided, keep claims general and use "[Add a specific example from your experience]" where a real detail is needed. Never invent one
- Sign off as [Your Name]

Return only the letter text, no additional commentary.`
      : `Prepare a short PREVIEW of a cover letter for this application.

${context}

${FACTUAL_ACCURACY_RULES}

Return ONLY valid JSON, no markdown:
{"opening": "One personalized opening paragraph (3-4 sentences) that isn't 'I am writing to apply...' and uses ONLY details from the candidate background or job description.",
 "positioning": ["3 short bullets recommending how this candidate should position themselves for this role, based only on what was provided"]}`

    const stream = new ReadableStream({
      async start(controller) {
        try {
          let fullText = ''
          const anthropicStream = await client.messages.stream({
            model: 'claude-sonnet-4-6',
            max_tokens: isPro ? 1024 : 500,
            messages: [{ role: 'user', content: prompt }],
          })
          for await (const chunk of anthropicStream) {
            if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
              fullText += chunk.delta.text
              controller.enqueue(enc.encode(' '))
            }
          }

          let letter = ''
          let positioning: string[] = []
          if (isPro) {
            letter = fullText.trim()
          } else {
            const m = fullText.match(/\{[\s\S]*\}/)
            if (m) {
              const parsed = JSON.parse(m[0])
              letter = typeof parsed.opening === 'string' ? parsed.opening.trim() : ''
              positioning = Array.isArray(parsed.positioning) ? parsed.positioning.filter((p: unknown) => typeof p === 'string').slice(0, 3) : []
            }
          }
          if (letter.length < 80) throw new Error('The cover letter came back empty. You have not been charged — please try again.')

          const recorded = await recordSuccessfulUsage(ctx, 'cover_letter', {
            requestId: bindUsageRequestId(requestId, { jobTitle, company, jobDesc, resume, tone }),
          })
          if (!recorded.ok) {
            controller.enqueue(enc.encode('\n\nPAYWALL:' + JSON.stringify(paywallResponseBody('cover_letter', { reason: 'cover_letter_locked', used: recorded.used, limit: recorded.limit, remaining: 0 }))))
            controller.close()
            return
          }

          await saveToolResult(user.id, 'cover_letter', `Cover letter ${isPro ? '' : 'preview '}for ${jobTitle} at ${company}.`, { jobTitle, company, tone, letter: letter.slice(0, 500) })
          const remaining = isPro || recorded.limit === null ? null : Math.max(0, recorded.limit - recorded.used)
          controller.enqueue(enc.encode('\n\nRESULT:' + JSON.stringify({ letter, preview: !isPro, positioning, used: recorded.used, limit: recorded.limit, remaining })))
          controller.close()
        } catch (err) {
          console.error('[cover-letter] error:', err)
          // Nothing was charged on this path.
          const msg = err instanceof Error && err.message.includes('not been charged') ? err.message : 'Generation failed. You have not been charged — please try again.'
          controller.enqueue(enc.encode('\n\nERROR:' + msg))
          controller.close()
        }
      },
    })
    return new Response(stream, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' } })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Generation failed' }, { status: 500 })
  }
}
