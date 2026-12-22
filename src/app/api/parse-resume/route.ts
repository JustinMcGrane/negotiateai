import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { allowRequest, clientIp } from '@/lib/rate-limit'
import { getEntitlementContext } from '@/lib/entitlements/server'

export const runtime = 'nodejs'
export const maxDuration = 60

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!allowRequest(`parse-resume:${user.id}:${clientIp(req)}`, 10, 60_000)) {
      return NextResponse.json({ error: 'Too many requests. Please wait a minute.' }, { status: 429 })
    }
    const ctx = await getEntitlementContext(user.id)
    // Free accounts get a small hourly cap so Claude PDF parsing cannot run unbounded.
    if (ctx.plan !== 'pro' && !allowRequest(`parse-resume-free:${user.id}`, 5, 60 * 60_000)) {
      return NextResponse.json({ error: 'Too many requests. Please wait and try again.' }, { status: 429 })
    }
    const formData = await req.formData()
    const file = formData.get('file') as File | null
    if (!file) return NextResponse.json({ error: 'No file provided' }, { status: 400 })

    const name = file.name.toLowerCase()
    const type = file.type

    const isPdf = type === 'application/pdf' || name.endsWith('.pdf')
    const isDocx = type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || name.endsWith('.docx')
    const isTxt = type === 'text/plain' || name.endsWith('.txt')

    if (!isPdf && !isDocx && !isTxt) {
      return NextResponse.json({ error: 'Unsupported file type. Please upload a PDF, DOCX, or TXT file.' }, { status: 400 })
    }

    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    let text = ''

    if (isTxt) {
      text = buffer.toString('utf-8').replace(/\s{3,}/g, '\n\n').trim()
      if (!text || text.length < 10) {
        return NextResponse.json({ error: 'Could not read the file. Please check it has content.' }, { status: 422 })
      }
      if (text.length > 12000) text = text.slice(0, 12000) + '\n[Truncated for length]'
      return NextResponse.json({ text, filename: file.name })
    } else if (isPdf) {
      const base64 = buffer.toString('base64')
      const stream = new ReadableStream({
        async start(controller) {
          try {
            let fullText = ''
            const anthropicStream = await client.messages.stream({
              model: 'claude-sonnet-4-6',
              max_tokens: 4096,
              messages: [{
                role: 'user',
                content: [
                  {
                    type: 'document',
                    source: { type: 'base64', media_type: 'application/pdf', data: base64 },
                  },
                  {
                    type: 'text',
                    text: 'Extract all text from this resume exactly as written, preserving the structure (sections, bullet points, dates, job titles, company names). Output only the raw text content, no commentary, no summaries.',
                  },
                ],
              }],
            })
            for await (const chunk of anthropicStream) {
              if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
                fullText += chunk.delta.text
                controller.enqueue(new TextEncoder().encode(' '))
              }
            }
            let extractedText = fullText.replace(/\s{3,}/g, '\n\n').trim()
            if (!extractedText || extractedText.length < 50) {
              controller.enqueue(new TextEncoder().encode('\n\nERROR:Could not extract text from the file. Please try a different format.'))
              controller.close()
              return
            }
            if (extractedText.length > 12000) extractedText = extractedText.slice(0, 12000) + '\n[Resume truncated for length]'
            controller.enqueue(new TextEncoder().encode('\n\nRESULT:' + JSON.stringify({ text: extractedText, filename: file.name })))
            controller.close()
          } catch (err) {
            console.error('[parse-resume] error:', err)
            controller.enqueue(new TextEncoder().encode('\n\nERROR:Failed to parse file.'))
            controller.close()
          }
        }
      })
      return new Response(stream, {
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
      })
    } else if (isDocx) {
      const mammoth = await import('mammoth')
      const result = await mammoth.extractRawText({ buffer })
      text = result.value
      text = text.replace(/\s{3,}/g, '\n\n').trim()
      if (!text || text.length < 50) {
        return NextResponse.json({ error: 'Could not extract text from the file. Please try a different format.' }, { status: 422 })
      }
      if (text.length > 12000) text = text.slice(0, 12000) + '\n[Resume truncated for length]'
      return NextResponse.json({ text, filename: file.name })
    }
  } catch (err) {
    console.error('parse-resume error:', err)
    return NextResponse.json({ error: 'Failed to parse file.' }, { status: 500 })
  }
}
