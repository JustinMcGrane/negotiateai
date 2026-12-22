'use client'
import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { ChevronDown, Menu, X } from 'lucide-react'

const TOOLS = [
  { label: 'Career Coach', href: '/ai-career-coach' },
  { label: 'Salary Negotiation Guide', href: '/salary-negotiation' },
  { label: 'How to Ask for a Raise', href: '/how-to-ask-for-a-raise' },
  { label: 'Salary Calculators', href: '/salary-calculator' },
  { label: 'Compensation Analyzer', href: '/compensation-analyzer' },
  { label: 'Offer Evaluator', href: '/offer-evaluator' },
  { label: 'Counter-Offer Builder', href: '/counter-offer-builder' },
  { label: 'Equity Calculator', href: '/equity-calculator' },
  { label: 'Negotiation Simulator', href: '/negotiation-simulator' },
  { label: 'Interview Salary Coach', href: '/interview-salary-coach' },
  { label: 'Resume Skills Guide', href: '/resume-skills' },
  { label: 'Raise Calculator', href: '/raise-calculator' },
  { label: 'Salary to Hourly Calculator', href: '/salary-to-hourly-calculator' },
  { label: 'Paycheck Calculator', href: '/paycheck-calculator' },
  { label: 'Raise Request Builder', href: '/raise-request-builder' },
  { label: 'Objection Handler', href: '/objection-handler' },
  { label: 'Negotiation Playbook', href: '/negotiation-playbook' },
]

const RESOURCES = [
  { label: 'Why Professionals Leave Money on the Table', href: '/blog/why-professionals-leave-money-on-table' },
  { label: 'How to Negotiate a SaaS Job Offer', href: '/blog/how-to-negotiate-saas-job-offer' },
  { label: 'What Your Equity Is Actually Worth', href: '/blog/what-your-equity-is-actually-worth' },
  { label: 'Recruiter Types and How to Handle Them', href: '/blog/recruiter-types-and-how-to-handle' },
  { label: 'What to Say When a Recruiter Asks Your Salary', href: '/blog/what-to-say-when-recruiter-asks-current-salary' },
  { label: 'How to Negotiate a Remote Job Offer', href: '/blog/how-to-negotiate-remote-job-offer' },
  { label: 'Software Engineer Salary by City (2026)', href: '/blog/average-software-engineer-salary-by-city' },
  { label: 'How to Ask for a Raise: Scripts That Work', href: '/blog/how-to-ask-for-a-raise-scripts-that-work' },
  { label: 'How to Evaluate a Job Offer', href: '/blog/how-to-evaluate-a-job-offer' },
]

function Dropdown({ label, items }: { label: string; items: { label: string; href: string }[] }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="true"
        style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 14, fontWeight: 500, color: open ? '#4A90D9' : '#374151', background: 'none', border: 'none', cursor: 'pointer', padding: '7px 10px', borderRadius: 6 }}
      >
        {label} <ChevronDown size={14} style={{ transition: 'transform 0.15s', transform: open ? 'rotate(180deg)' : 'none' }} />
      </button>
      {open && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, marginTop: 4,
          background: '#fff', border: '0.5px solid #e5e7eb', borderRadius: 10,
          boxShadow: '0 8px 24px rgba(0,0,0,0.08)', padding: '6px 0',
          minWidth: 220, zIndex: 100,
        }}>
          {items.map(item => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              style={{ display: 'block', padding: '8px 16px', fontSize: 13, color: '#374151', textDecoration: 'none' }}
              onMouseEnter={e => { e.currentTarget.style.background = '#EBF5FB'; e.currentTarget.style.color = '#4A90D9' }}
              onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#374151' }}
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

function MobileSection({ label, items, onNavigate }: { label: string; items: { label: string; href: string }[]; onNavigate: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(v => !v)}
        style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 4px', background: 'none', border: 'none', fontSize: 15, fontWeight: 600, color: '#0f172a', cursor: 'pointer' }}
      >
        {label}
        <ChevronDown size={16} style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
      </button>
      {open && (
        <div style={{ display: 'flex', flexDirection: 'column', padding: '0 0 8px 8px' }}>
          {items.map(item => (
            <Link key={item.href} href={item.href} onClick={onNavigate} style={{ padding: '10px 8px', fontSize: 14, color: '#374151', textDecoration: 'none' }}>
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

export function LandingNav() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [drawerTop, setDrawerTop] = useState(60)

  useEffect(() => {
    if (!mobileOpen) return
    const updateTop = () => {
      const header = document.querySelector('header')
      setDrawerTop(header ? Math.round(header.getBoundingClientRect().bottom) : 60)
    }
    updateTop()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMobileOpen(false) }
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', updateTop)
    window.addEventListener('scroll', updateTop, { passive: true })
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', updateTop)
      window.removeEventListener('scroll', updateTop)
      document.body.style.overflow = prev
    }
  }, [mobileOpen])

  return (
    <>
      <nav style={{ display: 'flex', alignItems: 'center', gap: 4 }} className="landing-nav">
        <Link href="/resume-builder" className="landing-nav-link" style={{ fontSize: 14, fontWeight: 500, color: '#374151', textDecoration: 'none', padding: '7px 10px', borderRadius: 6 }}>
          AI Resume Builder
        </Link>
        <Link href="/job-tracker" className="landing-nav-link" style={{ fontSize: 14, fontWeight: 500, color: '#374151', textDecoration: 'none', padding: '7px 10px', borderRadius: 6 }}>
          Job Tracker
        </Link>
        <Dropdown label="Tools" items={TOOLS} />
        <Dropdown label="Resources" items={RESOURCES} />
      </nav>

      <button
        type="button"
        className="landing-nav-toggle"
        aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
        aria-expanded={mobileOpen}
        aria-controls="landing-mobile-menu"
        onClick={() => setMobileOpen(v => !v)}
      >
        {mobileOpen ? <X size={22} /> : <Menu size={22} />}
      </button>

      {mobileOpen && (
        <div className="landing-nav-backdrop" style={{ top: drawerTop }} onClick={() => setMobileOpen(false)}>
          <div
            id="landing-mobile-menu"
            className="landing-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
            onClick={e => e.stopPropagation()}
          >
            <Link href="/resume-builder" onClick={() => setMobileOpen(false)} style={{ display: 'block', padding: '12px 4px', fontSize: 15, fontWeight: 600, color: '#0f172a', textDecoration: 'none' }}>
              AI Resume Builder
            </Link>
            <Link href="/job-tracker" onClick={() => setMobileOpen(false)} style={{ display: 'block', padding: '12px 4px', fontSize: 15, fontWeight: 600, color: '#0f172a', textDecoration: 'none' }}>
              Job Tracker
            </Link>
            <MobileSection label="Tools" items={TOOLS} onNavigate={() => setMobileOpen(false)} />
            <MobileSection label="Resources" items={RESOURCES} onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      <style>{`
        .landing-nav-toggle { display: none; }
        @media (max-width: 767px) {
          .landing-nav { display: none !important; }
          .landing-nav-toggle {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 40px;
            height: 40px;
            border: 1px solid #e5e7eb;
            border-radius: 8px;
            background: #fff;
            color: #0f172a;
            cursor: pointer;
            flex-shrink: 0;
          }
          .landing-nav-backdrop {
            position: fixed;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(15, 23, 42, 0.4);
            z-index: 80;
          }
          .landing-nav-drawer {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            max-height: calc(100dvh - var(--cookie-banner-height, 0px) - 72px);
            overflow-y: auto;
            background: #fff;
            padding: 8px 20px 24px;
            box-shadow: 0 16px 40px rgba(15, 23, 42, 0.16);
          }
        }
        @media (max-width: 768px) { .tool-landing-header { padding: 0 16px !important; } }
        .landing-nav-link:hover { color: #4A90D9 !important; }
      `}</style>
    </>
  )
}
