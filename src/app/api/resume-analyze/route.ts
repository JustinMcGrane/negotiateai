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

  const resumeSnippet = resumeText.slice(0, 6000)
  const jdSnippet = hasJD ? jobDescription.slice(0, 1000) : null

  const prompt = `You are an expert resume coach. Analyze this resume and return ONLY a JSON object, no markdown, no code blocks.

RESUME:
${resumeSnippet}
${targetRole ? `\nTARGET ROLE: ${targetRole}` : ''}
${jdSnippet ? `\nJOB DESCRIPTION:\n${jdSnippet}` : ''}

Return exactly this JSON (keep all string values concise, 1-2 sentences max):
{"overallScore":75,"atsScore":70,"summary":"2 sentence assessment.","marketPosition":"one sentence.","sections":[{"name":"Summary/Headline","score":70,"feedback":"feedback"},{"name":"Work Experience","score":75,"feedback":"feedback"},{"name":"Skills","score":70,"feedback":"feedback"},{"name":"Education","score":80,"feedback":"feedback"},{"name":"Format & ATS","score":70,"feedback":"feedback"}],"strengths":["strength 1","strength 2","strength 3"],"criticalIssues":["issue 1","issue 2","issue 3"],"bulletRewrites":[{"original":"bullet from resume","rewritten":"stronger version","reason":"why"},{"original":"bullet","rewritten":"stronger","reason":"why"},{"original":"bullet","rewritten":"stronger","reason":"why"}],"missingKeywords":["kw1","kw2","kw3","kw4","kw5"],"topPriorities":["priority 1","priority 2","priority 3"],"interviewReadiness":"one sentence."${hasJD ? ',"jdMatchScore":65,"jdKeywordsFound":["keyword1","keyword2","keyword3"],"jdKeywordsMissing":["missing1","missing2","missing3","missing4","missing5"]' : ''}}`

  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 1500,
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
