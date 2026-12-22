'use client'

export default function SalaryRoleError({
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', padding: '48px 24px', textAlign: 'center' }}>
      <h1 style={{ fontSize: 20, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>
        Salary guide temporarily unavailable
      </h1>
      <p style={{ fontSize: 14, color: '#64748b', marginBottom: 24, maxWidth: 360, lineHeight: 1.6 }}>
        We could not load this salary guide right now. Please try again.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        style={{ background: '#2D6EA8', color: '#fff', padding: '11px 22px', borderRadius: 9, fontSize: 14, fontWeight: 600, border: 0, cursor: 'pointer' }}
      >
        Try again
      </button>
    </div>
  )
}
