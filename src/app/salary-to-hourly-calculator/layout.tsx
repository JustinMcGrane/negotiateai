import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Annual Salary to Hourly Calculator: $120k = $57.69/hr',
  description: 'Convert annual salary to hourly pay: salary ÷ 2,080 hours (40 hrs × 52 wks). $60k = $28.85/hr, $120k = $57.69/hr. Adjust hours and weeks. Free.',
  alternates: { canonical: 'https://www.gethayven.com/salary-to-hourly-calculator' },
  openGraph: {
    title: 'Annual Salary to Hourly Calculator: $120k = $57.69/hr',
    description: 'Convert annual salary to hourly pay: salary ÷ 2,080 hours (40 hrs × 52 wks). $60k = $28.85/hr, $120k = $57.69/hr. Adjust hours and weeks. Free.',
    url: 'https://www.gethayven.com/salary-to-hourly-calculator',
    type: 'website',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Hayven' }],
  },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
