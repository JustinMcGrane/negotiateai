import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Paycheck Calculator — Take-Home Pay After Taxes | Hayven',
  description: 'Free paycheck calculator. Enter your salary, filing status, and state to estimate your federal and state taxes, FICA deductions, and net take-home pay per paycheck.',
  alternates: { canonical: 'https://www.gethayven.com/paycheck-calculator' },
  openGraph: {
    title: 'Paycheck Calculator — Take-Home Pay After Taxes',
    description: 'Free paycheck calculator. Enter your salary, filing status, and state to estimate your federal and state taxes, FICA deductions, and net take-home pay per paycheck.',
    url: 'https://www.gethayven.com/paycheck-calculator',
    type: 'website',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Hayven' }],
  },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
