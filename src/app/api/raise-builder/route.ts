import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import Anthropic from '@anthropic-ai/sdk'
import { getUserProfile, formatProfileContext } from '@/lib/profile-context'

export const maxDuration = 60

function getClient() { return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }) }

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: profileData } = await supabase.from('profiles').select('plan').eq('id', user.id).single()
    if (!['pro', 'elite'].includes((profileData?.plan ?? '').toLowerCase())) return NextResponse.json({ error: 'Pro subscription required' }, { status: 403 })

    const { role, currentSalary, targetSalary, timeInRole, wins } = await req.json()

    const profile = await getUserProfile().catch(() => null)
    const profileContext = formatProfileContext(profile)
    const contextBlock = profileContext ? `\n\n${profileContext}\n` : ''

    const prompt = `You are a salary negotiation expert. Return ONLY valid JSON.${contextBlock}
Details:
- Role: ${role}
- Current salary: $${currentSalary}
- Target salary: $${targetSalary}
- Time in role: ${timeInRole}
- Key wins: ${wins}

Return this JSON (use \\n for newlines in email):
{
  "subject": "Email subject line",
  "email": "Full raise request email body",
  "talkingPoints": ["Point 1 for the in-person conversation", "Point 2", "Point 3"],
  "timing": "1-2 sentences of advice on when and how to have this conversation"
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
          controller.enqueue(new TextEncoder().encode('\n\nRESULT:' + JSON.stringify(JSON.parse(match[0]))))
          controller.close()
        } catch (err) {
          console.error('[raise-builder] error:', err)
          controller.enqueue(new TextEncoder().encode('\n\nERROR:Failed'))
          controller.close()
        }
      }
    })
    return new Response(stream, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
    })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}
