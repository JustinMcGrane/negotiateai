import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'AI Career Coach — Meet Sarah | Hayven',
  description: 'Sarah is your personalized AI career coach. Get salary advice, resume feedback, negotiation coaching, and interview prep — all in one conversation.',
  alternates: { canonical: 'https://www.gethayven.com/ai-career-coach' },
  robots: { index: false, follow: true },
  openGraph: {
    title: 'AI Career Coach — Meet Sarah | Hayven',
    description: 'Sarah is your personalized AI career coach. Get salary advice, resume feedback, negotiation coaching, and interview prep — all in one conversation.',
    url: 'https://www.gethayven.com/sarah',
    type: 'website',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Hayven' }],
  },
}

export default function SarahLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
