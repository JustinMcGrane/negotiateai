import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  // Cookie is cleared server-side in this response — client then navigates
  return NextResponse.json({ ok: true })
}
