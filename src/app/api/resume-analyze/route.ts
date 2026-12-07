import { NextRequest } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { checkAndIncrementUsage } from '@/lib/usage'
import { saveToolResult } from '@/lib/tool-results'

export const maxDuration = 60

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

  const resumeSnippet = resumeText.slice(0, 10000)
  const jdSnippet = hasJD ? jobDescription.slice(0, 1000) : null

  const prompt = `You are an expert resume coach and recruiter with 15 years of experience. Analyze the resume below carefully and return ONLY valid JSON — no markdown, no code blocks, no commentary.

Read the entire resume before scoring. Base all feedback on what is actually written in the resume. For bullet rewrites, copy an actual bullet from the resume word-for-word as "original", then rewrite it stronger.
${targetRole ? `\nThe candidate is targeting: ${targetRole}` : ''}
${jdSnippet ? `\nJOB DESCRIPTION TO MATCH AGAINST:\n${jdSnippet}\n` : ''}
RESUME:
${resumeSnippet}

Return this JSON structure:
{
  "overallScore": <0-100 integer>,
  "atsScore": <0-100 integer>,
  "summary": "<2 sentences: what this resume does well and its biggest weakness>",
  "marketPosition": "<one sentence on how competitive this candidate is>",
  "sections": [
    {"name": "Summary/Headline", "score": <0-100>, "feedback": "<specific feedback referencing actual content>"},
    {"name": "Work Experience", "score": <0-100>, "feedback": "<specific feedback referencing actual content>"},
    {"name": "Skills", "score": <0-100>, "feedback": "<specific feedback>"},
    {"name": "Education", "score": <0-100>, "feedback": "<specific feedback>"},
    {"name": "Format & ATS", "score": <0-100>, "feedback": "<specific feedback>"}
  ],
  "strengths": ["<specific strength from the resume>", "<specific strength>", "<specific strength>"],
  "criticalIssues": ["<specific issue with actionable fix>", "<specific issue>", "<specific issue>"],
  "bulletRewrites": [
    {"original": "<exact bullet copied from the resume>", "rewritten": "<stronger version with metrics/impact>", "reason": "<why this is better>"},
    {"original": "<exact bullet copied from the resume>", "rewritten": "<stronger version>", "reason": "<why>"},
    {"original": "<exact bullet copied from the resume>", "rewritten": "<stronger version>", "reason": "<why>"}
  ],
  "missingKeywords": ["<keyword missing from resume>", "<keyword>", "<keyword>", "<keyword>", "<keyword>"],
  "topPriorities": ["<highest impact change to make>", "<second priority>", "<third priority>"],
  "interviewReadiness": "<one sentence assessment of how ready they are to interview>"${hasJD ? `,
  "jdMatchScore": <0-100 integer>,
  "jdKeywordsFound": ["<keyword from JD found in resume>", "<keyword>", "<keyword>"],
  "jdKeywordsMissing": ["<keyword from JD missing from resume>", "<keyword>", "<keyword>", "<keyword>", "<keyword>"]` : ''}
}`

  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 2000,
      temperature: 0,
      messages: [{ role: 'user', content: prompt }],
    })

    const fullText = response.content[0].type === 'text' ? response.content[0].text : ''
    const jsonMatch = fullText.match(/\{[\s\S]*\}/)
    if (!jsonMatch) throw new Error('No JSON in response')
    const parsed = JSON.parse(jsonMatch[0])

    const sarahUpgradeMessage = !isPro
      ? `I've identified exactly what's holding your resume back. With Pro, I can rewrite your entire resume line by line and tailor it to specific job descriptions.`
      : null

    await saveToolResult(user.id, 'resume', `Resume scored ${parsed.overallScore}/100 (ATS: ${parsed.atsScore}). Top issues: ${(parsed.criticalIssues ?? []).slice(0, 2).join('; ')}.`, parsed)

    return new Response(JSON.stringify({ ...parsed, used: usage.used, limit: usage.limit, sarahUpgradeMessage }), {
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (err) {
    console.error('resume-analyze error:', err)
    return new Response(JSON.stringify({ error: 'Analysis failed' }), { status: 500 })
  }
}
