import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Best Resume Skills to List in 2026 | Hayven',
  description: 'Browse 200+ in-demand resume skills by category: tech, marketing, design, finance, operations, and more. Copy the exact keywords that get past ATS and impress hiring managers.',
  alternates: { canonical: 'https://www.gethayven.com/resume-skills' },
  openGraph: {
    title: 'Best Resume Skills to List in 2026',
    description: 'Browse 200+ in-demand resume skills by category: tech, marketing, design, finance, operations, and more. Copy the exact keywords that get past ATS and impress hiring managers.',
    url: 'https://www.gethayven.com/resume-skills',
    type: 'website',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Hayven' }],
  },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
