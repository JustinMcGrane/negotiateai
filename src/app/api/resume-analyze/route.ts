import { NextRequest } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { checkAndIncrementUsage } from '@/lib/usage'
import { saveToolResult } from '@/lib/tool-results'

export const maxDuration = 120

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('plan')
    .eq('id', user.id)
    .single()

  const isPro = profile?.plan === 'pro' || profile?.plan === 'elite'
  const usage = await checkAndIncrementUsage(user.id, 'resume', isPro)

  if (!usage.allowed) {
    return new Response(JSON.stringify({
      error: 'limit_reached',
      message: `Pro subscription required. Sign up free at gethayven.com/signup`,
      used: usage.used,
      limit: usage.limit,
    }), { status: 429 })
  }

  const { resumeText, targetRole, jobDescription } = await req.json()
  const hasJD = jobDescription && jobDescription.trim().length > 50

  const resumeSnippet = resumeText.slice(0, 8000)
  const jdSnippet = hasJD ? jobDescription.slice(0, 1000) : null

  const prompt = `You are an expert resume coach. Analyze this resume and return ONLY valid JSON — no markdown, no code blocks, no commentary.

CRITICAL JSON RULES:
- All string values must be properly escaped. Never use unescaped apostrophes or quotation marks inside strings.
- Replace apostrophes (') with the word they contract (e.g. "do not" instead of "don't", "company goals" instead of "company's goals").
- Never copy raw resume text verbatim — paraphrase it cleanly without special characters.
- Read all dates carefully and calculate tenure accurately from the exact dates shown. Never estimate or infer tenure — use only what is explicitly written on the resume.
${targetRole ? `\nTarget role: ${targetRole}` : ''}${jdSnippet ? `\nJob description:\n${jdSnippet}` : ''}

Resume:
${resumeSnippet}

Return this JSON (keep all string values to 1-2 sentences max, no special characters):
{
  "overallScore": 75,
  "atsScore": 70,
  "summary": "2 sentence assessment.",
  "marketPosition": "1 sentence.",
  "sections": [
    {"name": "Summary/Headline", "score": 70, "feedback": "specific feedback"},
    {"name": "Work Experience", "score": 75, "feedback": "specific feedback"},
    {"name": "Skills", "score": 70, "feedback": "specific feedback"},
    {"name": "Education", "score": 80, "feedback": "specific feedback"},
    {"name": "Format & ATS", "score": 70, "feedback": "specific feedback"}
  ],
  "strengths": ["strength 1", "strength 2", "strength 3"],
  "criticalIssues": ["issue 1", "issue 2", "issue 3"],
  "bulletRewrites": [
    {"original": "paraphrased summary of bullet", "rewritten": "stronger version", "reason": "why"},
    {"original": "paraphrased summary of bullet", "rewritten": "stronger", "reason": "why"},
    {"original": "paraphrased summary of bullet", "rewritten": "stronger", "reason": "why"}
  ],
  "missingKeywords": ["kw1", "kw2", "kw3", "kw4", "kw5"],
  "topPriorities": ["priority 1", "priority 2", "priority 3"],
  "interviewReadiness": "1 sentence."${hasJD ? `,
  "jdMatchScore": 65,
  "jdKeywordsFound": ["kw1", "kw2", "kw3"],
  "jdKeywordsMissing": ["kw1", "kw2", "kw3", "kw4", "kw5"]` : ''}
}`

  const stream = new ReadableStream({
    async start(controller) {
      try {
        let fullText = ''
        const anthropicStream = await client.messages.stream({
          model: 'claude-sonnet-4-6',
          max_tokens: 2000,
          messages: [{ role: 'user', content: prompt }],
        })

        for await (const chunk of anthropicStream) {
          if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
            fullText += chunk.delta.text
            controller.enqueue(new TextEncoder().encode(' '))
          }
        }

        const jsonMatch = fullText.match(/\{[\s\S]*\}/)
        if (!jsonMatch) throw new Error('No JSON in response')
        const parsed = JSON.parse(jsonMatch[0])

        const sarahUpgradeMessage = !isPro
          ? `I've identified exactly what's holding your resume back. With Pro, I can rewrite your entire resume line by line and tailor it to specific job descriptions.`
          : null

        await saveToolResult(user.id, 'resume', `Resume scored ${parsed.overallScore}/100 (ATS: ${parsed.atsScore}). Top issues: ${(parsed.criticalIssues ?? []).slice(0, 2).join('; ')}.`, parsed)

        const result = JSON.stringify({ ...parsed, used: usage.used, limit: usage.limit, sarahUpgradeMessage })
        controller.enqueue(new TextEncoder().encode('\n\nRESULT:' + result))
        controller.close()
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        console.error('resume-analyze error:', msg)
        controller.enqueue(new TextEncoder().encode('\n\nERROR:' + msg))
        controller.close()
      }
    }
  })

  return new Response(stream, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
  })
}
