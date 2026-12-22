import type { Metadata } from 'next'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-c-bg flex items-start sm:items-center justify-center p-4 overflow-y-auto">
      {children}
    </div>
  )
}
