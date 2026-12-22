import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { safeInternalPath } from '@/lib/acquisition'

function isPublicResumeSeo(pathname: string): boolean {
  return pathname === '/resume-builder' || pathname.startsWith('/resume-builder/')
    || pathname === '/resume-coach' || pathname.startsWith('/resume-coach/')
    || pathname === '/resume-templates' || pathname.startsWith('/resume-templates/')
    || pathname === '/resume-skills' || pathname.startsWith('/resume-skills/')
}

function needsAuthCheck(pathname: string): boolean {
  if (pathname.startsWith('/tools/salaries')) return false
  if (isPublicResumeSeo(pathname)) return false
  return (
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/tools') ||
    pathname === '/resume' || pathname.startsWith('/resume/') ||
    pathname.startsWith('/progress') ||
    pathname.startsWith('/account') ||
    pathname.startsWith('/report') ||
    pathname.startsWith('/jobs') ||
    pathname.startsWith('/tracker') ||
    pathname.startsWith('/roleplay') ||
    pathname.startsWith('/live-coach') ||
    pathname.startsWith('/onboarding') ||
    pathname.startsWith('/analyze') ||
    pathname.startsWith('/recruiter') ||
    pathname.startsWith('/settings') ||
    pathname.startsWith('/goals') ||
    pathname.startsWith('/calendar') ||
    pathname.startsWith('/team') ||
    pathname.startsWith('/tasks') ||
    pathname.startsWith('/payments') ||
    pathname.startsWith('/brand-deals') ||
    pathname.startsWith('/development') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/signup')
  )
}

function isProtected(pathname: string): boolean {
  if (isPublicResumeSeo(pathname)) return false
  return (
    pathname.startsWith('/dashboard') ||
    (pathname.startsWith('/tools') && !pathname.startsWith('/tools/salaries')) ||
    pathname === '/resume' || pathname.startsWith('/resume/') ||
    pathname.startsWith('/progress') ||
    pathname.startsWith('/account') ||
    pathname.startsWith('/report') ||
    pathname.startsWith('/jobs') ||
    pathname.startsWith('/tracker') ||
    pathname.startsWith('/roleplay') ||
    pathname.startsWith('/live-coach') ||
    pathname.startsWith('/onboarding') ||
    pathname.startsWith('/analyze') ||
    pathname.startsWith('/recruiter') ||
    pathname.startsWith('/settings') ||
    pathname.startsWith('/goals') ||
    pathname.startsWith('/calendar') ||
    pathname.startsWith('/team') ||
    pathname.startsWith('/tasks') ||
    pathname.startsWith('/payments') ||
    pathname.startsWith('/brand-deals') ||
    pathname.startsWith('/development')
  )
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (!needsAuthCheck(pathname)) {
    return NextResponse.next()
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    if (isProtected(pathname)) {
      const login = new URL('/login', request.url)
      login.searchParams.set('redirect', pathname)
      return NextResponse.redirect(login)
    }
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
    if (isProtected(pathname)) {
      const login = new URL('/login', request.url)
      login.searchParams.set('redirect', pathname)
      return NextResponse.redirect(login)
    }
    return NextResponse.next()
  }

  const isAuthRoute = pathname.startsWith('/login') || pathname.startsWith('/signup')

  if (!user && isProtected(pathname)) {
    const login = new URL('/login', request.url)
    login.searchParams.set('redirect', pathname)
    return NextResponse.redirect(login)
  }

  if (user && isAuthRoute) {
    const redirect = safeInternalPath(request.nextUrl.searchParams.get('redirect'), '/dashboard')
    return NextResponse.redirect(new URL(redirect, request.url))
  }

  return supabaseResponse
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
