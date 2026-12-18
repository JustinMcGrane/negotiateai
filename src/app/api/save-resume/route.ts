import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const { title, content } = await req.json()
    if (!content || typeof content !== 'string') {
      return NextResponse.json({ error: 'No content provided' }, { status: 400 })
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    if (content.length > 100000) {
      return NextResponse.json({ error: 'Resume is too long to save.' }, { status: 413 })
    }

    // Saving the same text twice returns the existing resume instead of creating a duplicate.
    const { data: existing } = await supabase
      .from('resumes')
      .select('id, title')
      .eq('user_id', user.id)
      .eq('content', content)
      .limit(1)
      .maybeSingle()
    if (existing) return NextResponse.json({ id: existing.id, title: existing.title, duplicate: true })

    const { data, error } = await supabase
      .from('resumes')
      .insert({
        user_id: user.id,
        title: (typeof title === 'string' && title.trim() ? title.trim().slice(0, 120) : 'Resume ' + new Date().toLocaleDateString()),
        content,
      })
      .select()
      .single()

    if (error) throw error
    return NextResponse.json({ id: data.id, title: data.title })
  } catch (err) {
    console.error('save-resume error:', err)
    return NextResponse.json({ error: 'Failed to save resume.' }, { status: 500 })
  }
}
