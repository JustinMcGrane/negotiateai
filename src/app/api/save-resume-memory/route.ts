import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { resumeText, filename } = await req.json()
    if (!resumeText || typeof resumeText !== 'string') {
      return NextResponse.json({ error: 'Missing resumeText' }, { status: 400 })
    }

    const serviceClient = createServiceClient()

    // Load existing memory so we merge, not overwrite
    const { data: existing } = await serviceClient
      .from('sarah_memory')
      .select('context')
      .eq('user_id', user.id)
      .single()

    const existingContext = (existing?.context as Record<string, string>) ?? {}
    const merged = {
      ...existingContext,
      resumeText: resumeText.slice(0, 12000),
      resumeFilename: filename ?? 'resume',
      resumeUploadedAt: new Date().toISOString(),
    }

    await serviceClient.from('sarah_memory').upsert({
      user_id: user.id,
      context: merged,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' })

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[save-resume-memory]', err)
    return NextResponse.json({ error: 'Failed to save' }, { status: 500 })
  }
}
