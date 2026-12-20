import Link from 'next/link'
import { ResumeCoachClient } from './ResumeCoachClient'

const schema = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Hayven AI Resume Coach',
  url: 'https://www.gethayven.com/resume-coach',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  offers: [
    { '@type': 'Offer', name: 'Hayven Free', price: '0', priceCurrency: 'USD', description: 'One resume analysis with a preview of the premium parts' },
    { '@type': 'Offer', name: 'Hayven Pro', price: '20', priceCurrency: 'USD' },
  ],
  description: 'Upload your resume and get an estimated ATS score, strengths, missing keywords, and rewritten example bullets. Free accounts include one analysis preview.',
}

export default function ResumeCoachPage() {
  return (
    <div style={{ background: '#0f172a', color: '#fff' }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <section style={{ maxWidth: 760, margin: '0 auto', padding: '40px 20px 8px' }}>
        <p style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a5b4fc', marginBottom: 12 }}>Resume coach</p>
        <h1 style={{ fontSize: 'clamp(28px, 5vw, 42px)', fontWeight: 800, lineHeight: 1.15, letterSpacing: '-0.03em', margin: '0 0 16px' }}>
          AI resume coach with an ATS score and specific rewrites
        </h1>
        <p style={{ fontSize: 16, lineHeight: 1.7, color: 'rgba(255,255,255,0.72)', margin: '0 0 16px' }}>
          Upload a PDF or DOCX resume and Hayven reviews it the way a recruiter would: estimated ATS compatibility, section-by-section feedback, missing keywords, and rewritten example bullets. A free account includes one resume analysis, shown as a preview of the premium parts. Full rewrites, job-specific tailoring, and PDF download are part of Pro.
        </p>
        <p style={{ fontSize: 15, lineHeight: 1.7, color: 'rgba(255,255,255,0.6)', margin: '0 0 20px' }}>
          You do not need a credit card to start. After you sign in, Sarah can walk through the findings with you. If you already have an account, sign in and run your analysis from this page or from the resume workspace.
        </p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
          <Link href="/signup?intent=resume" style={{ display: 'inline-flex', alignItems: 'center', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: '#fff', padding: '12px 20px', borderRadius: 10, fontSize: 14, fontWeight: 700, textDecoration: 'none' }}>
            Create a free account
          </Link>
          <Link href="/login?redirect=/resume-coach" style={{ display: 'inline-flex', alignItems: 'center', color: '#c7d2fe', padding: '12px 8px', fontSize: 14, fontWeight: 600, textDecoration: 'none' }}>
            Sign in
          </Link>
        </div>
      </section>
      <ResumeCoachClient />
    </div>
  )
}
