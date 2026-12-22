// Same-origin check for cookie-authenticated POST endpoints such as logout.
// Browsers send Origin on cross-site POSTs; requiring a matching Origin or
// Referer host blocks a third-party page from signing the user out.
export function isSameOriginRequest(req: Request): boolean {
  const host = req.headers.get('host')?.trim().toLowerCase()
  if (!host) return false

  const origin = req.headers.get('origin')
  if (origin) {
    try {
      return new URL(origin).host.toLowerCase() === host
    } catch {
      return false
    }
  }

  const referer = req.headers.get('referer')
  if (referer) {
    try {
      return new URL(referer).host.toLowerCase() === host
    } catch {
      return false
    }
  }

  return false
}
