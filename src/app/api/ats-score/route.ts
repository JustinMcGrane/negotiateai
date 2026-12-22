import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { canUseFeature, getEntitlementContext, paywallResponseBody, recordSuccessfulUsage } from '@/lib/entitlements/server'

export const runtime = 'nodejs'
export const maxDuration = 60

function getClient() { return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }) }

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const ctx = await getEntitlementContext(user.id)
    const decision = await canUseFeature(ctx, 'resume_analysis')
    if (ctx.plan !== 'pro' && !decision.allowed) {
      return NextResponse.json(paywallResponseBody('resume_analysis', decision), { status: 403 })
    }

    const body = await req.json().catch(() => ({}))
    const resumeText = typeof body.resumeText === 'string' ? body.resumeText : ''
    const jobDescription = typeof body.jobDescription === 'string' ? body.jobDescription : ''
    if (!resumeText.trim()) return NextResponse.json({ error: 'No resume text provided' }, { status: 400 })

    const jobSection = jobDescription
      ? `\n\nJOB DESCRIPTION TO MATCH AGAINST:\n---\n${jobDescription.slice(0, 4000)}\n---\nScore keyword match based on how well the resume matches this specific job.`
      : '\n\nNo job description provided — score based on general ATS best practices.'

    const prompt = `You are an ATS (Applicant Tracking System) expert. Analyze this resume and return ONLY valid JSON.${jobSection}

RESUME:
---
${resumeText.slice(0, 6000)}
---

Return this exact JSON:
{
  "overallScore": <0-100 integer>,
  "sections": {
    "keywords": { "score": <0-100>, "label": "Keyword Match", "issue": "<one specific issue or null>" },
    "formatting": { "score": <0-100>, "label": "ATS Formatting", "issue": "<one specific issue or null>" },
    "impact": { "score": <0-100>, "label": "Impact & Metrics", "issue": "<one specific issue or null>" },
    "length": { "score": <0-100>, "label": "Length & Density", "issue": "<one specific issue or null>" }
  },
  "topIssues": ["<most critical fix>", "<second most critical fix>", "<third most critical fix>"],
  "missingKeywords": ["<keyword 1>", "<keyword 2>", "<keyword 3>", "<keyword 4>", "<keyword 5>"]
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
          const recorded = await recordSuccessfulUsage(ctx, 'resume_analysis', { requestId: crypto.randomUUID() })
          if (!recorded.ok) {
            controller.enqueue(new TextEncoder().encode('\n\nPAYWALL:' + JSON.stringify(paywallResponseBody('resume_analysis', { reason: 'resume_analysis_limit_reached', used: recorded.used, limit: recorded.limit, remaining: 0 }))))
            controller.close()
            return
          }
          controller.enqueue(new TextEncoder().encode('\n\nRESULT:' + JSON.stringify(parsed)))
          controller.close()
        } catch (err) {
          console.error('[ats-score] error:', err)
          controller.enqueue(new TextEncoder().encode('\n\nERROR:Failed to score resume'))
          controller.close()
        }
      }
    })
    return new Response(stream, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
    })
  } catch (e) {
    console.error('[ats-score]', e)
    return NextResponse.json({ error: 'Failed to score resume' }, { status: 500 })
  }
}
