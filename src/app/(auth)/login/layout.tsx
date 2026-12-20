import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Sign in | Hayven',
  description: 'Sign in to Hayven to continue with Sarah, your AI career coach, and pick up your resume, salary, and negotiation work.',
  robots: { index: false, follow: false },
}

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
