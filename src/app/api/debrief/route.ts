import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { proGateResponse } from '@/lib/entitlements/server'

export const maxDuration = 60

function getClient() { return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }) }

export async function POST(req: NextRequest) {
  try {
    const supabaseAuth = await createClient()
    const { data: { user } } = await supabaseAuth.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const gate = await proGateResponse(user.id, 'negotiation_tools')
    if (gate) return gate

    const { transcript, role, offer, target, personaLabel } = await req.json()
    const userId = user.id

    const prompt = `You are a salary negotiation coach. Analyze this negotiation transcript and return ONLY valid JSON.

Role: ${role}
Initial offer: $${offer}
Candidate's target: $${target}
Recruiter persona: ${personaLabel}

Transcript:
${transcript}

Return this JSON:
{
  "overallScore": 74,
  "confidenceScore": 68,
  "tacticsScore": 80,
  "outcome": "1-2 sentence description of how the negotiation ended",
  "strengths": ["What the candidate did well 1", "Strength 2", "Strength 3"],
  "improvements": ["What to improve 1", "Improvement 2", "Improvement 3"],
  "emailDraft": "A ready-to-send follow-up counter-offer email based on the negotiation"
}`

    const stream = new ReadableStream({
      async start(controller) {
        try {
          let fullText = ''
          const anthropicStream = await getClient().messages.stream({
            model: 'claude-sonnet-4-6',
            max_tokens: 1200,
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
          const debrief = JSON.parse(match[0])

          if (userId) {
            const supabase = createServiceClient()
            await supabase.from('sessions').insert({
              user_id: userId,
              role,
              offer: String(offer),
              target: String(target),
              persona_name: personaLabel,
              overall_score: debrief.overallScore,
              confidence_score: debrief.confidenceScore,
              tactics_score: debrief.tacticsScore,
              outcome: debrief.outcome,
              email_draft: debrief.emailDraft,
              strengths: debrief.strengths,
              improvements: debrief.improvements,
            })
            try { await supabase.rpc('increment_sessions_used', { user_id: userId }) } catch {}
          }

          controller.enqueue(new TextEncoder().encode('\n\nRESULT:' + JSON.stringify(debrief)))
          controller.close()
        } catch (err) {
          console.error('[debrief] error:', err)
          controller.enqueue(new TextEncoder().encode('\n\nERROR:Debrief failed'))
          controller.close()
        }
      }
    })
    return new Response(stream, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
    })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Debrief failed' }, { status: 500 })
  }
}
