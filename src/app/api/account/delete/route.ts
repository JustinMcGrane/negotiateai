import { NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export async function POST() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const svc = createServiceClient()
  const { error } = await svc.auth.admin.deleteUser(user.id)
  if (error) {
    console.error('[account/delete]', error)
    return NextResponse.json({ error: 'Could not delete the account' }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
