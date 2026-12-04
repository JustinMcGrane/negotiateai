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
