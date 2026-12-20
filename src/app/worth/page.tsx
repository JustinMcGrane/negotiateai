import { WorthClient } from './WorthClient'

const schema = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Hayven salary checker',
  url: 'https://www.gethayven.com/worth',
  applicationCategory: 'FinanceApplication',
  operatingSystem: 'Web',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  description: 'Enter a job title, location, and current salary to see an estimated market median and whether you may be underpaid.',
}

export default function WorthPage() {
  return (
    <div style={{ background: '#0f172a' }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <WorthClient />
      <section style={{ maxWidth: 640, margin: '0 auto', padding: '0 20px 72px', color: 'rgba(255,255,255,0.72)' }}>
        <h2 style={{ fontSize: 22, fontWeight: 800, color: '#fff', margin: '0 0 12px' }}>How this market-value check works</h2>
        <p style={{ fontSize: 15, lineHeight: 1.7, margin: '0 0 14px' }}>
          Enter your job title, optional location, and current salary. Hayven estimates a market median and range for that role, then shows whether your pay sits below, near, or above that estimate. The figures are AI-generated estimates for informational purposes, not a guarantee of what any employer will pay.
        </p>
        <p style={{ fontSize: 15, lineHeight: 1.7, margin: '0 0 14px' }}>
          Use the result as a starting point for a raise conversation or a job offer. If the estimate shows a gap, you can create a free account to talk it through with Sarah, try the salary calculators, and review the pricing page for what Free and Pro include.
        </p>
        <h2 style={{ fontSize: 22, fontWeight: 800, color: '#fff', margin: '28px 0 12px' }}>What you can do next</h2>
        <ul style={{ margin: 0, paddingLeft: 20, fontSize: 15, lineHeight: 1.8, listStyle: 'disc' }}>
          <li>Compare the estimated median with your current salary and the 25th–75th range.</li>
          <li>Check take-home pay with the salary, hourly, and paycheck calculators, which are included on the free plan.</li>
          <li>Create a free account for 5 coaching messages with Sarah, one resume analysis preview, and a job tracker for up to 3 applications.</li>
        </ul>
      </section>
    </div>
  )
}
