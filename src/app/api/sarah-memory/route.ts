import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/server'

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const serviceClient = createServiceClient()
    const [{ data: memoryData }, { data: profile }] = await Promise.all([
      serviceClient.from('sarah_memory').select('context').eq('user_id', user.id).single(),
      serviceClient.from('profiles').select('plan, name').eq('id', user.id).single(),
    ])

    const isPro = ['pro', 'elite'].includes((profile?.plan ?? '').toLowerCase())
    const firstName = profile?.name?.split(' ')[0] || null
    return NextResponse.json({ memory: memoryData?.context ?? {}, isPro, firstName })
  } catch {
    return NextResponse.json({ memory: {} })
  }
}

// Users can remove anything Sarah remembered that is wrong. With a key, removes just that item; without, clears everything.
export async function DELETE(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await req.json().catch(() => ({}))
    const key = typeof body?.key === 'string' ? body.key.slice(0, 40) : null
    const svc = createServiceClient()

    if (!key) {
      await svc.from('sarah_memory').upsert({ user_id: user.id, context: {}, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
      return NextResponse.json({ memory: {} })
    }
    const { data } = await svc.from('sarah_memory').select('context').eq('user_id', user.id).maybeSingle()
    const context = { ...((data?.context as Record<string, string>) ?? {}) }
    delete context[key]
    await svc.from('sarah_memory').upsert({ user_id: user.id, context, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
    return NextResponse.json({ memory: context })
  } catch {
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}
