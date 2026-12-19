import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'AI Resume Coach — ATS Score & Instant Feedback | Hayven',
  description: 'Upload your resume and get honest, specific feedback in seconds. Sarah identifies ATS issues, weak bullets, missing metrics, and rewrites sections so you can compete.',
  alternates: { canonical: 'https://www.gethayven.com/resume-coach' },
  openGraph: {
    title: 'AI Resume Coach — ATS Score & Instant Feedback',
    description: 'Upload your resume and get honest, specific feedback in seconds. Sarah identifies ATS issues, weak bullets, missing metrics, and rewrites sections so you can compete.',
    url: 'https://www.gethayven.com/resume-coach',
    type: 'website',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Hayven' }],
  },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
