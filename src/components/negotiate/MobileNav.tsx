'use client'
import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard, UserCircle, FileText, Search, MoreHorizontal,
  TrendingUp, Calculator, DollarSign, PenSquare, ClipboardList, MessageSquare, BarChart2, Settings, X,
} from 'lucide-react'

const items = [
  { label: 'Home', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Sarah', href: '/recruiter', icon: UserCircle },
  { label: 'Resume', href: '/resume', icon: FileText },
  { label: 'Jobs', href: '/jobs', icon: Search },
]

const moreLinks = [
  { label: 'Comp Analyzer', href: '/tools/comp-analyzer', icon: TrendingUp },
  { label: 'Equity Calculator', href: '/tools/equity-calc', icon: Calculator },
  { label: 'Cost of Not Negotiating', href: '/tools/cost-calculator', icon: DollarSign },
  { label: 'Cover Letter', href: '/tools/cover-letter', icon: PenSquare },
  { label: 'Application Tracker', href: '/tracker', icon: ClipboardList },
  { label: 'Interview Salary Coach', href: '/tools/interview-coach', icon: MessageSquare },
  { label: 'Progress', href: '/progress', icon: BarChart2 },
  { label: 'Account', href: '/account', icon: Settings },
]

export function MobileNav() {
  const path = usePathname()
  const [moreOpen, setMoreOpen] = useState(false)
  const moreActive = moreLinks.some(item => path === item.href || path.startsWith(item.href + '/'))

  return (
    <>
      {moreOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="More tools"
          style={{
            position: 'fixed', inset: 0, zIndex: 60,
            background: 'rgba(15,23,42,0.4)',
          }}
          onClick={() => setMoreOpen(false)}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              position: 'absolute', left: 0, right: 0,
              bottom: 'var(--mobile-nav-height, 64px)',
              background: '#fff',
              borderTopLeftRadius: 16,
              borderTopRightRadius: 16,
              padding: '16px 16px 20px',
              maxHeight: '70dvh',
              overflowY: 'auto',
              boxShadow: '0 -8px 32px rgba(15,23,42,0.16)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>More tools</div>
              <button type="button" aria-label="Close more tools" onClick={() => setMoreOpen(false)} style={{ background: 'none', border: 'none', color: '#64748b', padding: 6 }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ display: 'grid', gap: 4 }}>
              {moreLinks.map(item => {
                const active = path === item.href || path.startsWith(item.href + '/')
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10,
                      padding: '12px 10px', borderRadius: 10, textDecoration: 'none',
                      color: active ? '#2D6EA8' : '#0f172a',
                      background: active ? '#EBF5FB' : 'transparent',
                      fontSize: 14, fontWeight: active ? 700 : 500,
                    }}
                  >
                    <item.icon size={18} />
                    {item.label}
                  </Link>
                )
              })}
            </div>
          </div>
        </div>
      )}

      <nav
        className="app-mobile-nav"
        style={{
          position: 'fixed', bottom: 0, left: 0, right: 0,
          background: '#EBF5FB',
          borderTop: '1px solid #C9E2F5',
          display: 'flex', zIndex: 50,
          minHeight: 'var(--mobile-nav-height, 64px)',
          paddingBottom: 'env(safe-area-inset-bottom)',
          boxShadow: '0 -2px 12px rgba(37,99,235,0.08)',
        }}
      >
        {items.map((item) => {
          const active = path === item.href || path.startsWith(item.href + '/')
          return (
            <Link key={item.href} href={item.href} style={{
              flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
              padding: '12px 4px 10px', gap: 4, textDecoration: 'none',
              color: active ? '#2D6EA8' : '#7AB8E8',
              fontSize: 10, fontWeight: active ? 700 : 400,
              transition: 'color 0.15s',
            }}>
              <item.icon size={20} strokeWidth={active ? 2.5 : 1.8} />
              {item.label}
            </Link>
          )
        })}
        <button
          type="button"
          aria-expanded={moreOpen}
          aria-label="More tools"
          onClick={() => setMoreOpen(v => !v)}
          style={{
            flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
            padding: '12px 4px 10px', gap: 4, background: 'none', border: 'none',
            color: moreOpen || moreActive ? '#2D6EA8' : '#7AB8E8',
            fontSize: 10, fontWeight: moreOpen || moreActive ? 700 : 400,
          }}
        >
          <MoreHorizontal size={20} strokeWidth={moreOpen || moreActive ? 2.5 : 1.8} />
          More
        </button>
      </nav>
    </>
  )
}
