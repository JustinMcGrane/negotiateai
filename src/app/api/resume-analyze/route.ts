import { NextRequest } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { saveToolResult } from '@/lib/tool-results'
import { canUseFeature, getEntitlementContext, paywallResponseBody, recordSuccessfulUsage } from '@/lib/entitlements/server'
import { FACTUAL_ACCURACY_RULES } from '@/lib/resume-accuracy'
import { loadCareerProfile } from '@/lib/career-profile-server'

export const maxDuration = 120

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const enc = new TextEncoder()
const json = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return json({ error: 'Unauthorized' }, 401)

  // 1. Read-only access check. Nothing is charged yet.
  const ctx = await getEntitlementContext(user.id)
  const decision = await canUseFeature(ctx, 'resume_analysis')
  if (!decision.allowed) return json(paywallResponseBody('resume_analysis', decision), 403)

  // 2. Validate the submission BEFORE any work so invalid input never costs an allowance.
  let body: { resumeText?: unknown; targetRole?: unknown; jobDescription?: unknown; requestId?: unknown }
  try { body = await req.json() } catch { return json({ error: 'invalid_input', message: 'Invalid request.' }, 400) }
  const resumeText = typeof body.resumeText === 'string' ? body.resumeText.trim() : ''
  if (resumeText.length < 100) {
    return json({ error: 'invalid_input', message: 'Please add your resume text (at least a few lines) and try again.' }, 400)
  }
  // If the user did not type a target role, use the one in their profile so the analysis aims at the right job.
  const typedRole = typeof body.targetRole === 'string' ? body.targetRole.trim().slice(0, 120) : ''
  const targetRole = typedRole || (await loadCareerProfile(supabase, user.id)).profile.targetJobTitle || ''
  const jobDescription = typeof body.jobDescription === 'string' ? body.jobDescription : ''
  const requestId = typeof body.requestId === 'string' ? body.requestId.slice(0, 80) : undefined
  const hasJD = jobDescription.trim().length > 50

  const resumeSnippet = resumeText.slice(0, 8000)
  const jdSnippet = hasJD ? jobDescription.slice(0, 1000) : null

  const prompt = `You are an expert resume coach. Analyze this resume and return ONLY valid JSON — no markdown, no code blocks, no commentary.

${FACTUAL_ACCURACY_RULES}

CRITICAL JSON RULES:
- All string values must be properly escaped. Never use unescaped apostrophes or quotation marks inside strings.
- Replace apostrophes (') with the word they contract (e.g. "do not" instead of "don't", "company goals" instead of "company's goals").
- Never copy raw resume text verbatim — paraphrase it cleanly without special characters, EXCEPT inside "rewritten" bullets where every number must be copied exactly as written on the resume.
- Read all dates carefully and calculate tenure accurately from the exact dates shown. Never estimate or infer tenure — use only what is explicitly written on the resume.
- Scores are estimates of resume quality, not guarantees about interviews or hiring outcomes.
${targetRole ? `\nTarget role: ${targetRole}` : ''}${jdSnippet ? `\nJob description:\n${jdSnippet}` : ''}

Resume:
${resumeSnippet}

Return this JSON (keep all string values to 1-2 sentences max, no special characters):
{
  "overallScore": 75,
  "atsScore": 70,
  "summary": "2 sentence assessment.",
  "marketPosition": "1 sentence.",
  "targetAlignment": "1-2 sentences on how well the resume fits the target role, or the role it appears aimed at.",
  "sections": [
    {"name": "Summary/Headline", "score": 70, "feedback": "specific feedback"},
    {"name": "Work Experience", "score": 75, "feedback": "specific feedback"},
    {"name": "Skills", "score": 70, "feedback": "specific feedback"},
    {"name": "Education", "score": 80, "feedback": "specific feedback"},
    {"name": "Format & ATS", "score": 70, "feedback": "specific feedback"}
  ],
  "strengths": ["strength 1", "strength 2", "strength 3"],
  "criticalIssues": ["issue 1", "issue 2", "issue 3"],
  "missingQualifications": ["gap the target role usually expects that the resume does not show"],
  "bulletRewrites": [
    {"original": "paraphrased summary of bullet", "rewritten": "stronger version using only facts from the resume", "reason": "why"},
    {"original": "paraphrased summary of bullet", "rewritten": "stronger", "reason": "why"},
    {"original": "paraphrased summary of bullet", "rewritten": "stronger", "reason": "why"}
  ],
  "optimizedSummary": "A rewritten professional summary of 2-3 sentences that uses only facts already on the resume.",
  "missingKeywords": ["kw1", "kw2", "kw3", "kw4", "kw5"],
  "topPriorities": ["priority 1", "priority 2", "priority 3"],
  "infoNeeded": ["a metric or detail that would strengthen the resume that the user should supply, if any"],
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
          max_tokens: 2500,
          messages: [{ role: 'user', content: prompt }],
        })

        for await (const chunk of anthropicStream) {
          if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
            fullText += chunk.delta.text
            controller.enqueue(enc.encode(' '))
          }
        }

        const jsonMatch = fullText.match(/\{[\s\S]*\}/)
        if (!jsonMatch) throw new Error('The analysis came back empty. You have not been charged — please try again.')
        const parsed = JSON.parse(jsonMatch[0])
        if (typeof parsed.overallScore !== 'number' || !Array.isArray(parsed.sections) || parsed.sections.length === 0) {
          throw new Error('The analysis was incomplete. You have not been charged — please try again.')
        }

        // 3. Only a valid result is charged, atomically. If a concurrent request already used the last allowance,
        //    the result is withheld and the paywall is returned instead.
        const recorded = await recordSuccessfulUsage(ctx, 'resume_analysis', { requestId })
        if (!recorded.ok) {
          controller.enqueue(enc.encode('\n\nPAYWALL:' + JSON.stringify(paywallResponseBody('resume_analysis', { reason: 'resume_analysis_limit_reached', used: recorded.used, limit: recorded.limit, remaining: 0 }))))
          controller.close()
          return
        }

        const isPro = ctx.plan === 'pro'
        const sarahUpgradeMessage = !isPro
          ? `I've identified the biggest improvements for your resume. I can also rewrite the entire document around your target role and prepare a downloadable version with Pro.`
          : null

        await saveToolResult(user.id, 'resume', `Resume scored ${parsed.overallScore}/100 (ATS: ${parsed.atsScore}). Top issues: ${(parsed.criticalIssues ?? []).slice(0, 2).join('; ')}.`, parsed)

        const remaining = isPro || recorded.limit === null ? null : Math.max(0, recorded.limit - recorded.used)
        controller.enqueue(enc.encode('\n\nRESULT:' + JSON.stringify({ ...parsed, used: recorded.used, limit: recorded.limit, remaining, sarahUpgradeMessage })))
        controller.close()
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        console.error('resume-analyze error:', msg)
        // Nothing was charged on this path.
        controller.enqueue(enc.encode('\n\nERROR:' + msg))
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
  })
}
