import { NextRequest } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { checkAndIncrementUsage } from '@/lib/usage'

export const maxDuration = 60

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

  const prompt = `You are a senior technical recruiter and career coach with 15 years of experience reviewing resumes for top-tier companies including Google, Meta, Amazon, McKinsey, and leading startups.

Analyze this resume and return ONLY a valid JSON object with no markdown, no commentary, no code blocks.

RESUME:
${resumeText}
${targetRole ? `\nTARGET ROLE: ${targetRole}` : ''}
${hasJD ? `\nJOB DESCRIPTION:\n${jobDescription}` : ''}

Return exactly this JSON structure:
{"overallScore":0-100,"atsScore":0-100,"summary":"3-4 sentence assessment referencing actual resume content","marketPosition":"one sentence on market positioning","sections":[{"name":"Summary/Headline","score":0-100,"feedback":"specific feedback"},{"name":"Work Experience","score":0-100,"feedback":"specific feedback"},{"name":"Skills","score":0-100,"feedback":"specific feedback"},{"name":"Education","score":0-100,"feedback":"specific feedback"},{"name":"Overall Format & ATS","score":0-100,"feedback":"specific feedback"}],"strengths":["strength 1","strength 2","strength 3"],"criticalIssues":["issue 1","issue 2","issue 3"],"bulletRewrites":[{"original":"exact bullet from resume","rewritten":"stronger version with metrics","reason":"why it's better"},{"original":"exact bullet","rewritten":"stronger version","reason":"why"},{"original":"exact bullet","rewritten":"stronger version","reason":"why"}],"missingKeywords":["kw1","kw2","kw3","kw4","kw5","kw6"],"topPriorities":["priority 1","priority 2","priority 3"],"interviewReadiness":"one sentence verdict"}

Be specific — reference actual jobs, companies, and bullets from the resume. Return only the JSON object.`

  const stream = new ReadableStream({
    async start(controller) {
      try {
        let fullText = ''
        const anthropicStream = await client.messages.stream({
          model: 'claude-sonnet-4-6',
          max_tokens: 2048,
          messages: [{ role: 'user', content: prompt }],
        })

        for await (const chunk of anthropicStream) {
          if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
            fullText += chunk.delta.text
            // Send a heartbeat so the connection stays alive
            controller.enqueue(new TextEncoder().encode(' '))
          }
        }

        const jsonMatch = fullText.match(/\{[\s\S]*\}/)
        if (!jsonMatch) throw new Error('No JSON in response')
        const parsed = JSON.parse(jsonMatch[0])

        const sarahUpgradeMessage = !isPro
          ? `I've identified exactly what's holding your resume back. With Pro, I can rewrite your entire resume line by line and tailor it to specific job descriptions.`
          : null

        const result = JSON.stringify({ ...parsed, used: usage.used, limit: usage.limit, sarahUpgradeMessage })
        controller.enqueue(new TextEncoder().encode('\n\nRESULT:' + result))
        controller.close()
      } catch (err) {
        console.error('resume-analyze error:', err)
        controller.enqueue(new TextEncoder().encode('\n\nERROR:Analysis failed'))
        controller.close()
      }
    }
  })

  return new Response(stream, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
  })
}
