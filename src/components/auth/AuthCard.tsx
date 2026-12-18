import Link from 'next/link'
import Image from 'next/image'

// Shared card for the forgot-password and reset-password pages, in Hayven's brand colors:
// navy text, slate borders, blue links and the orange-to-red primary button used across the site.
export const authStyles = `
  .hv-auth-input { width: 100%; height: 46px; box-sizing: border-box; padding: 0 14px; font-size: 14px; color: #0f172a;
    background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; outline: none; transition: border-color .15s, box-shadow .15s; }
  .hv-auth-input::placeholder { color: #94a3b8; }
  .hv-auth-input:focus { border-color: #4169E1; box-shadow: 0 0 0 3px rgba(65,105,225,0.15); }
  .hv-auth-btn { width: 100%; height: 48px; border: none; border-radius: 10px; color: #fff; font-size: 15px; font-weight: 700; cursor: pointer;
    background: linear-gradient(135deg, #f59e0b 0%, #ef4444 100%); transition: opacity .15s, transform .05s; }
  .hv-auth-btn:hover:not(:disabled) { opacity: .92; }
  .hv-auth-btn:active:not(:disabled) { transform: translateY(1px); }
  .hv-auth-btn:disabled { opacity: .6; cursor: not-allowed; }
  .hv-auth-link { color: #4169E1; font-weight: 600; text-decoration: none; }
  .hv-auth-link:hover { text-decoration: underline; }
`

export const authLabel: React.CSSProperties = { display: 'block', fontSize: 12, fontWeight: 700, color: '#64748b', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 8 }

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div style={{ width: '100%', maxWidth: 420, background: '#fff', border: '1px solid #e2e8f0', borderRadius: 18, padding: '40px 36px', boxShadow: '0 20px 50px rgba(15,23,42,0.08)', fontFamily: '-apple-system, BlinkMacSystemFont, Inter, sans-serif' }}>
      <style>{authStyles}</style>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 28 }}>
        <Link href="/" aria-label="Hayven home" style={{ display: 'block' }}>
          <Image src="/logo.svg" alt="Hayven" width={180} height={49} priority style={{ objectFit: 'contain', display: 'block' }} />
        </Link>
      </div>
      <h1 style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-0.03em', color: '#0f172a', textAlign: 'center', margin: '0 0 8px' }}>{title}</h1>
      {subtitle && <p style={{ fontSize: 14, lineHeight: 1.6, color: '#64748b', textAlign: 'center', margin: '0 0 28px' }}>{subtitle}</p>}
      {children}
    </div>
  )
}

export function AuthError({ message }: { message: string }) {
  return <div role="alert" style={{ fontSize: 13, color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: '10px 14px' }}>{message}</div>
}

export function AuthSuccessIcon() {
  return (
    <div style={{ width: 56, height: 56, margin: '0 auto 20px', borderRadius: 16, background: '#ecfdf5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10b981', fontSize: 24 }} aria-hidden="true">✓</div>
  )
}
