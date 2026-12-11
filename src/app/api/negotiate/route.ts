import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { checkAndIncrementUsage } from '@/lib/usage'

export const maxDuration = 60

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const { messages, systemPrompt } = await req.json()

    const { data: profile } = await supabase
      .from('profiles')
      .select('plan')
      .eq('id', user.id)
      .single()

    const isPro = ['pro', 'elite'].includes((profile?.plan ?? '').toLowerCase())

    const usage = await checkAndIncrementUsage(user.id, 'sarah', isPro)

    if (!usage.allowed) {
      let upgradeHook = "You're on the verge of a breakthrough."
      try {
        const recentMessages = messages.slice(-6)
        const hookRes = await client.messages.create({
          model: 'claude-sonnet-4-6',
          max_tokens: 80,
          messages: [{
            role: 'user',
            content: `Based on this conversation, write ONE punchy sentence (max 15 words) that highlights what the user stands to gain by continuing with Sarah. Reference their specific situation if possible. No quotes, no intro, just the sentence.\n\nConversation:\n${recentMessages.map((m: {role: string; content: string}) => `${m.role}: ${m.content}`).join('\n')}`,
          }],
        })
        if (hookRes.content[0].type === 'text') upgradeHook = hookRes.content[0].text.trim()
      } catch { /* best effort */ }

      return NextResponse.json({
        error: 'limit_reached',
        upgradeHook,
        used: usage.used,
        limit: usage.limit,
      }, { status: 429 })
    }

    const stream = new ReadableStream({
      async start(controller) {
        try {
          let fullText = ''
          const anthropicStream = await client.messages.stream({
            model: 'claude-sonnet-4-6',
            max_tokens: 300,
            system: systemPrompt,
            messages,
          })
          for await (const chunk of anthropicStream) {
            if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
              fullText += chunk.delta.text
              controller.enqueue(new TextEncoder().encode(' '))
            }
          }
          controller.enqueue(new TextEncoder().encode('\n\nRESULT:' + JSON.stringify({ reply: fullText, used: usage.used, limit: usage.limit, isPro })))
          controller.close()
        } catch (err) {
          console.error('[negotiate] error:', err)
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
