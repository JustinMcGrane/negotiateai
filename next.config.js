/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: false,
  outputFileTracingIncludes: {
    '/api/export-resume-pdf': ['./public/fonts/**/*'],
  },
  async redirects() {
    return [
      // SEO merges (Dec 2026): duplicate pages consolidated into the page that already ranks.
      { source: '/blog/how-to-negotiate-a-salary', destination: '/salary-negotiation', permanent: true },
      { source: '/blog/how-to-negotiate-salary-after-job-offer', destination: '/blog/how-to-negotiate-salary-offer', permanent: true },
      { source: '/blog/how-to-ask-for-a-raise-scripts-that-work', destination: '/how-to-ask-for-a-raise', permanent: true },
      // Exact role paths only; /resume-builder itself is not redirected.
      { source: '/resume-builder/software-engineer', destination: '/blog/software-engineer-resume', permanent: true },
      { source: '/resume-builder/product-manager', destination: '/blog/product-manager-resume', permanent: true },
      { source: '/resume-builder/marketing-manager', destination: '/blog/marketing-manager-resume', permanent: true },
      { source: '/resume-builder/account-executive', destination: '/blog/account-executive-resume', permanent: true },
      { source: '/resume-builder/data-scientist', destination: '/blog/data-scientist-resume', permanent: true },
      { source: '/resume-builder/ux-designer', destination: '/blog/ux-designer-resume', permanent: true },
      { source: '/resume-builder/project-manager', destination: '/blog/project-manager-resume', permanent: true },
      { source: '/resume-builder/financial-analyst', destination: '/blog/financial-analyst-resume', permanent: true },
      { source: '/resume-builder/operations-manager', destination: '/blog/operations-manager-resume', permanent: true },
    ]
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ]
  },
}

module.exports = nextConfig
