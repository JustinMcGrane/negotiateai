export function GET() {
  const body = `User-agent: *
Allow: /

# Block Next.js build assets — not useful content
Disallow: /_next/static/
Disallow: /_next/image

# Auth pages
Disallow: /login
Disallow: /signup
Disallow: /forgot-password
Disallow: /reset-password

# App (authenticated)
Disallow: /api/
Disallow: /dashboard
Disallow: /account
Disallow: /progress
Disallow: /jobs
Disallow: /resume
Disallow: /goals
Disallow: /team
Disallow: /development
Disallow: /tasks
Disallow: /report
Disallow: /tracker
Disallow: /settings
Disallow: /roleplay
Disallow: /payments
Disallow: /brand-deals
Disallow: /live-coach
Disallow: /calendar
Disallow: /recruiter
Disallow: /onboarding
Disallow: /analyze
Disallow: /upgrade
Disallow: /feedback
Disallow: /unsubscribe
Disallow: /tools/comp-analyzer
Disallow: /tools/offer-evaluator
Disallow: /tools/equity-calc
Disallow: /tools/cost-calculator
Disallow: /tools/playbook
Disallow: /tools/counter-offer
Disallow: /tools/objections
Disallow: /tools/raise-builder
Disallow: /tools/simulator
Disallow: /tools/interview-coach
Disallow: /tools/annual-review
Disallow: /tools/promotion-planner
Disallow: /tools/competing-offer
Disallow: /tools/career-timeline
Disallow: /tools/cover-letter

Sitemap: https://www.gethayven.com/sitemap.xml`
  return new Response(body, { headers: { 'Content-Type': 'text/plain' } })
}
