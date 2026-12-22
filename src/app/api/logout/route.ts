import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isSameOriginRequest } from '@/lib/csrf'

export async function POST(req: NextRequest) {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  const supabase = await createClient()
  await supabase.auth.signOut()
  // Cookie is cleared server-side in this response — client then navigates
  return NextResponse.json({ ok: true })
}
