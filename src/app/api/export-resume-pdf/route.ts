import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { proGateResponse } from '@/lib/entitlements/server'
import { clean, parseResume, findResumeStart, findResumeEnd } from '@/lib/resume-pdf-parse'
import { renderResumePdf, type FallbackHeader } from '@/lib/resume-pdf-render'

export const runtime = 'nodejs'
export const maxDuration = 30

export async function POST(req: NextRequest) {
  try {
    // PDF download is a Pro feature. Enforced here, not just in the UI.
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const gate = await proGateResponse(user.id, 'resume_download')
    if (gate) return gate

    const body = await req.json()
    const { content } = body as { content: string }

    if (!content || typeof content !== 'string') {
      return NextResponse.json({ error: 'No content provided' }, { status: 400 })
    }
    if (content.length > 40000) {
      return NextResponse.json({ error: 'Content too long' }, { status: 413 })
    }

    // Debug: return parse info if ?debug=1
    const url = new URL(req.url)
    if (url.searchParams.get('debug') === '1') {
      const allLines = content.split('\n')
      const startIdx = findResumeStart(allLines)
      const endIdx = findResumeEnd(allLines)
      const parsed = parseResume(content)
      return NextResponse.json({ startIdx, endIdx, firstLine: clean(allLines[startIdx] ?? ''), lastLine: clean(allLines[endIdx - 1] ?? ''), nameLines: parsed.nameLines, contactLines: parsed.contactLines, sections: parsed.sections.map(s => s.heading) })
    }

    // The signed-in user's own name and email, used only when the resume has no header of its own.
    const { data: profile } = await createServiceClient().from('profiles').select('name').eq('id', user.id).maybeSingle()
    const fallback: FallbackHeader = { name: profile?.name || (user.user_metadata?.full_name as string | undefined) || null, email: user.email ?? null }

    const { buffer } = await renderResumePdf(content, fallback)

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="resume-hayven.pdf"',
        'Content-Length': buffer.length.toString(),
      },
    })
  } catch (err) {
    console.error('export-resume-pdf error:', err)
    return NextResponse.json({ error: 'Failed to generate PDF.' }, { status: 500 })
  }
}
