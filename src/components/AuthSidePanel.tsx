import { Check } from 'lucide-react'
import { getSignupCopy } from '@/lib/signup-copy'
import type { Intent } from '@/lib/acquisition'

// Right-hand panel on the login and signup pages. Says only what is true about the free plan.
export function AuthSidePanel({ intent, className }: { intent: Intent | null; className: string }) {
  const copy = getSignupCopy(intent)
  return (
    <div className={className} style={{ flex: 1, background: '#0f172a', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '48px 56px', position: 'relative', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', top: -80, right: -80, width: 400, height: 400, borderRadius: '50%', background: 'radial-gradient(circle, rgba(99,102,241,0.15) 0%, transparent 70%)' }} />
      <div style={{ position: 'relative', maxWidth: 420 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'rgba(255,255,255,0.4)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 18 }}>
          Included free
        </div>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {copy.included.map(item => (
            <li key={item} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 16 }}>
              <span style={{ width: 22, height: 22, borderRadius: '50%', background: 'rgba(16,185,129,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>
                <Check size={12} color="#34d399" />
              </span>
              <span style={{ fontSize: 15, color: 'rgba(255,255,255,0.85)', lineHeight: 1.5 }}>{item}</span>
            </li>
          ))}
        </ul>
        <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)', lineHeight: 1.6, marginTop: 24 }}>
          Pro ($20/month) adds unlimited coaching, complete resume rewrites and PDF download, and the full set of career tools. Upgrade only if you want it.
        </p>
      </div>
    </div>
  )
}
