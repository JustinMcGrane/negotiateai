/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: false,
  outputFileTracingIncludes: {
    '/api/export-resume-pdf': ['./public/fonts/**/*'],
  },
  async redirects() {
    return [
    ]
  },
}

module.exports = nextConfig
