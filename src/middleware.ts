import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { safeInternalPath } from '@/lib/acquisition'

// Routes that need auth checking — everything else passes through without touching Supabase.
// This prevents cookie-refresh responses from confusing crawlers on public pages.
const AUTH_RELEVANT_PREFIXES = [
  '/dashboard', '/tools', '/resume', '/progress', '/account', '/report',
  '/jobs', '/tracker', '/roleplay', '/live-coach', '/onboarding', '/analyze',
  '/login', '/signup',
]

function needsAuthCheck(pathname: string): boolean {
  // /tools/salaries is public — skip it
  if (pathname.startsWith('/tools/salaries')) return false
  return AUTH_RELEVANT_PREFIXES.some(p => pathname.startsWith(p))
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Public pages: skip Supabase entirely — no cookie dance, no redirect risk for crawlers
  if (!needsAuthCheck(pathname)) {
    return NextResponse.next()
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.next()
  }

  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options as Parameters<typeof supabaseResponse.cookies.set>[2])
          )
        },
      },
    }
  )

  let user = null
  try {
    const result = await Promise.race([
      supabase.auth.getUser(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000)),
    ]) as Awaited<ReturnType<typeof supabase.auth.getUser>>
    user = result.data.user
  } catch {
    return NextResponse.next()
  }

  const isAuthRoute = pathname.startsWith('/login') || pathname.startsWith('/signup')
  const isProtected =
    pathname.startsWith('/dashboard') ||
    (pathname.startsWith('/tools') && !pathname.startsWith('/tools/salaries')) ||
    (pathname === '/resume' || pathname.startsWith('/resume/')) ||
    pathname.startsWith('/progress') ||
    pathname.startsWith('/account') ||
    pathname.startsWith('/report') ||
    pathname.startsWith('/jobs') ||
    pathname.startsWith('/tracker') ||
    pathname.startsWith('/roleplay') ||
    pathname.startsWith('/live-coach') ||
    pathname.startsWith('/onboarding') ||
    pathname.startsWith('/analyze')

  if (!user && isProtected) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  if (user && isAuthRoute) {
    // Only same-site paths are honored. An absolute URL here would be an open redirect.
    const redirect = safeInternalPath(request.nextUrl.searchParams.get('redirect'), '/dashboard')
    return NextResponse.redirect(new URL(redirect, request.url))
  }

  return supabaseResponse
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
