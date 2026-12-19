import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Paycheck Calculator by State — Take-Home Pay | Hayven',
  description: 'Free paycheck calculator by state. Estimate federal and state taxes, FICA, and your net take-home pay per paycheck for any salary or hourly wage.',
  alternates: { canonical: 'https://www.gethayven.com/paycheck-calculator' },
  openGraph: {
    title: 'Paycheck Calculator by State — Take-Home Pay',
    description: 'Free paycheck calculator by state. Estimate federal and state taxes, FICA, and your net take-home pay per paycheck for any salary or hourly wage.',
    url: 'https://www.gethayven.com/paycheck-calculator',
    type: 'website',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Hayven' }],
  },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
