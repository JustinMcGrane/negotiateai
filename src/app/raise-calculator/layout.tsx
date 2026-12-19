import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: "Raise Calculator — See Your New Take-Home Pay | Hayven",
  description: 'Calculate your raise in seconds. Enter your current salary and raise percentage or amount to see your new salary, monthly pay, and take-home increase after taxes.',
  alternates: { canonical: 'https://www.gethayven.com/raise-calculator' },
  openGraph: {
    title: "Raise Calculator — See Your New Take-Home Pay",
    description: 'Calculate your raise in seconds. Enter your current salary and raise percentage or amount to see your new salary, monthly pay, and take-home increase after taxes.',
    url: 'https://www.gethayven.com/raise-calculator',
    type: 'website',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Hayven' }],
  },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
