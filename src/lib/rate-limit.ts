const buckets = new Map<string, { count: number; reset: number }>()

// Bound in-memory growth on a single serverless instance. Expired entries are
// pruned first; if the map is still full, the oldest windows are dropped.
const MAX_BUCKETS = 10_000

const IP_RE = /^[0-9a-fA-F:.]{3,64}$/

function sanitizeIp(raw: string | null | undefined): string | null {
  if (!raw) return null
  const ip = raw.trim().slice(0, 64)
  if (!ip || !IP_RE.test(ip)) return null
  return ip.toLowerCase()
}

function prune(now: number) {
  for (const [key, entry] of buckets) {
    if (now > entry.reset) buckets.delete(key)
  }
  if (buckets.size < MAX_BUCKETS) return
  const overflow = buckets.size - MAX_BUCKETS + Math.ceil(MAX_BUCKETS * 0.1)
  const oldest = [...buckets.entries()].sort((a, b) => a[1].reset - b[1].reset)
  for (let i = 0; i < overflow && i < oldest.length; i++) buckets.delete(oldest[i][0])
}

// Client IP for rate-limit keys.
// Prefer platform headers that the edge overwrites (`x-real-ip`, then
// `x-vercel-forwarded-for`). `x-forwarded-for` is a last resort because a
// client can supply the first hop when the platform does not replace it.
// Invalid or empty values never become the key: they collapse to "unknown",
// which is itself rate-limited so empty keys cannot bypass the limiter.
export function clientIp(req: Request): string {
  const realIp = sanitizeIp(req.headers.get('x-real-ip'))
  if (realIp) return realIp

  const vercel = req.headers.get('x-vercel-forwarded-for')
  const vercelIp = sanitizeIp(vercel?.split(',')[0])
  if (vercelIp) return vercelIp

  const forwarded = req.headers.get('x-forwarded-for')
  const forwardedIp = sanitizeIp(forwarded?.split(',')[0])
  if (forwardedIp) return forwardedIp

  return 'unknown'
}

// In-memory limiter for abuse control. Not a substitute for auth or plan checks.
// Counters live in process memory and reset per serverless instance, so a
// determined attacker can spread traffic across instances. Use a shared
// Upstash/Redis store when strict multi-instance production limits are required.
export function allowRequest(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now()
  prune(now)
  const safeKey = (typeof key === 'string' && key.trim() ? key.trim() : 'invalid-key').slice(0, 200)
  const entry = buckets.get(safeKey)
  if (!entry || now > entry.reset) {
    buckets.set(safeKey, { count: 1, reset: now + windowMs })
    return true
  }
  if (entry.count >= limit) return false
  entry.count++
  return true
}

export function rateLimitBucketCount(): number {
  return buckets.size
}

// Test helper: clears process-local counters between cases.
export function resetRateLimitBuckets() {
  buckets.clear()
}
