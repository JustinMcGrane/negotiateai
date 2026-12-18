'use client'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  LayoutDashboard, TrendingUp, FileSearch, Calculator, DollarSign,
  BookOpen, Mail, Shield, PenLine, Play, MessageSquare,
  BarChart2, Settings, CreditCard, ChevronRight,
  UserCircle, FileText, Search, ClipboardList, PenSquare, ArrowUpLeft,
  Zap, Users, Star, Award, GitCompare, Map,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type NavItem = { label: string; href: string; icon: LucideIcon; pro?: boolean }
type NavGroup = { label: string; items: NavItem[] }
type NavEntry = NavItem | NavGroup

const nav: NavEntry[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  {
    label: 'Career Hub',
    items: [
      { label: 'Career Coach', href: '/recruiter', icon: UserCircle },
      { label: 'Resume', href: '/resume', icon: FileText },
      { label: 'Job Search', href: '/jobs', icon: Search, pro: true },
      { label: 'Cover Letter', href: '/tools/cover-letter', icon: PenSquare },
      { label: 'Application Tracker', href: '/tracker', icon: ClipboardList },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { label: 'Comp Analyzer', href: '/tools/comp-analyzer', icon: TrendingUp },
      { label: 'Offer Evaluator', href: '/tools/offer-evaluator', icon: FileSearch, pro: true },
      { label: 'Equity Calculator', href: '/tools/equity-calc', icon: Calculator },
      { label: 'Cost of Not Negotiating', href: '/tools/cost-calculator', icon: DollarSign },
    ],
  },
  {
    label: 'Strategy',
    items: [
      { label: 'Negotiation Playbook', href: '/tools/playbook', icon: BookOpen, pro: true },
      { label: 'Counter-Offer Builder', href: '/tools/counter-offer', icon: Mail, pro: true },
      { label: 'Objection Handler', href: '/tools/objections', icon: Shield, pro: true },
      { label: 'Raise Request Builder', href: '/tools/raise-builder', icon: PenLine, pro: true },
    ],
  },
  {
    label: 'Practice',
    items: [
      { label: 'Negotiation Simulator', href: '/tools/simulator', icon: Play, pro: true },
      { label: 'Interview Salary Coach', href: '/tools/interview-coach', icon: MessageSquare },
      { label: 'Roleplay Practice', href: '/roleplay', icon: Users, pro: true },
      { label: 'Live Call Coaching', href: '/live-coach', icon: Zap, pro: true },
    ],
  },
  {
    label: 'Pro',
    items: [
      { label: 'Annual Review Coach', href: '/tools/annual-review', icon: Star, pro: true },
      { label: 'Promotion Planner', href: '/tools/promotion-planner', icon: Award, pro: true },
      { label: 'Competing Offer', href: '/tools/competing-offer', icon: GitCompare, pro: true },
      { label: 'Career Timeline', href: '/tools/career-timeline', icon: Map, pro: true },
    ],
  },
  { label: 'Progress', href: '/progress', icon: BarChart2 },
  { label: 'Settings', href: '/account', icon: Settings },
  { label: 'Billing', href: '/account/billing', icon: CreditCard },
]

export function Sidebar() {
  const path = usePathname()
  const [plan, setPlan] = useState<string | null>(null)

  useEffect(() => {
    createClient().auth.getUser().then(async ({ data }) => {
      if (!data.user) return
      const { data: profile } = await createClient().from('profiles').select('plan').eq('id', data.user.id).single()
      setPlan(profile?.plan ?? 'free')
    })
  }, [])

  return (
    <aside
      className="no-print"
      style={{
        width: 220,
        minHeight: '100vh',
        background: '#fff',
        borderRight: '1px solid #e2e8f0',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
      }}
    >
      {/* Logo */}
      <div style={{
        padding: '16px 16px 14px',
        borderBottom: '1px solid #e2e8f0',
        display: 'flex',
        alignItems: 'center',
      }}>
        <Link href="/dashboard" style={{ display: 'flex', alignItems: 'center' }}>
          <Image
            src="/logo.svg"
            alt="Hayven"
            width={130}
            height={36}
            style={{ objectFit: 'contain' }}
            priority
          />
        </Link>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: '6px 0', overflowY: 'auto' }}>
        {nav.map((item) => {
          if ('href' in item) {
            const active = path === item.href
            const Icon = item.icon
            return (
              <Link key={item.href} href={item.href} className="sidebar-link" style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '6px 10px', fontSize: 13,
                color: active ? '#0f172a' : '#64748b',
                background: active ? '#f1f5f9' : 'transparent',
                textDecoration: 'none',
                borderRadius: 7,
                margin: '1px 8px',
                fontWeight: active ? 600 : 400,
              }}>
                <Icon size={14} color={active ? '#0f172a' : '#94a3b8'} />
                {item.label}
              </Link>
            )
          }
          return (
            <div key={item.label}>
              <div style={{
                padding: '12px 18px 3px',
                fontSize: 10,
                color: '#94a3b8',
                letterSpacing: '0.07em',
                fontWeight: 600,
              }}>
                {item.label.toUpperCase()}
              </div>
              {item.items.map((sub) => {
                const active = path === sub.href
                const SubIcon = sub.icon
                return (
                  <Link key={sub.href} href={sub.href} className="sidebar-link" style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    padding: '5px 10px', fontSize: 13,
                    color: active ? '#0f172a' : '#64748b',
                    background: active ? '#f1f5f9' : 'transparent',
                    textDecoration: 'none',
                    borderRadius: 7,
                    margin: '1px 8px',
                    fontWeight: active ? 600 : 400,
                  }}>
                    <SubIcon size={14} color={active ? '#0f172a' : '#94a3b8'} />
                    <span style={{ flex: 1 }}>{sub.label}</span>
                    {sub.pro && plan !== null && plan !== 'pro' && plan !== 'elite' && (
                      <span style={{ fontSize: 9, fontWeight: 700, color: '#6366f1', background: '#eef2ff', borderRadius: 10, padding: '1px 6px' }}>PRO</span>
                    )}
                  </Link>
                )
              })}
            </div>
          )
        })}
      </nav>

      {/* Footer */}
      <div style={{
        padding: '10px 10px 14px',
        borderTop: '1px solid #e2e8f0',
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
      }}>
        {plan !== 'pro' && plan !== 'elite' && (
          <Link href="/upgrade" style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            background: '#0f172a',
            color: '#fff',
            borderRadius: 8,
            padding: '9px 12px',
            fontSize: 12,
            fontWeight: 600,
            textDecoration: 'none',
          }}>
            Upgrade to Pro
            <ChevronRight size={13} />
          </Link>
        )}
        <Link href="/" style={{
          display: 'flex', alignItems: 'center', gap: 6,
          padding: '5px 8px', fontSize: 12,
          color: '#94a3b8',
          textDecoration: 'none', borderRadius: 6,
        }}>
          <ArrowUpLeft size={12} />
          Back to website
        </Link>
      </div>
    </aside>
  )
}
