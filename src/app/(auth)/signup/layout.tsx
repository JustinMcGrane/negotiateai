import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Create your free Hayven account',
  description: 'Create a free Hayven account. No credit card required. Includes one resume analysis preview, salary calculators, and a job tracker for up to 3 applications.',
  robots: { index: false, follow: false },
}

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
