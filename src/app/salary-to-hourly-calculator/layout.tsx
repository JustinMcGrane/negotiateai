import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Salary to Hourly Calculator: $120k a Year = $57.69/hr',
  description: 'Convert salary to hourly pay instantly. $120k a year is $57.69/hr at 2,080 hours. See hourly, weekly, and monthly pay for any salary. Free.',
  alternates: { canonical: 'https://www.gethayven.com/salary-to-hourly-calculator' },
  openGraph: {
    title: 'Salary to Hourly Calculator: $120k a Year = $57.69/hr',
    description: 'Convert salary to hourly pay instantly. $120k a year is $57.69/hr at 2,080 hours. See hourly, weekly, and monthly pay for any salary. Free.',
    url: 'https://www.gethayven.com/salary-to-hourly-calculator',
    type: 'website',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Hayven' }],
  },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
