import { NextRequest, NextResponse } from 'next/server'
import { fetchSalaryData } from '@/lib/salaries/data'
import { getRoleBySlug } from '@/lib/salaries/roles'
import { allowRequest, clientIp } from '@/lib/rate-limit'

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export async function GET(req: NextRequest) {
  const slug = new URL(req.url).searchParams.get('slug')
  if (!slug) return NextResponse.json({ error: 'Missing slug' }, { status: 400 })
  if (slug.length > 80 || !SLUG_RE.test(slug)) {
    return NextResponse.json({ error: 'Role not found' }, { status: 404 })
  }

  // SSR salary pages call fetchSalaryData() directly. This public JSON route is
  // rate-limited and CDN-cached so unauthenticated traffic cannot drain Claude.
  if (!allowRequest(`salary-data:${clientIp(req)}`, 10, 60_000)) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  }

  const role = getRoleBySlug(slug)
  if (!role) return NextResponse.json({ error: 'Role not found' }, { status: 404 })

  try {
    const data = await fetchSalaryData(role.title, role.context)
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=3600' },
    })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Failed to fetch salary data' }, { status: 500 })
  }
}
