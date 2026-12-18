// Acquisition intent: remembers WHY a visitor came (resume help, job tracking, salary, ...) so the
// signup, onboarding and first tool all match it. Stores only a short intent label, never personal data.

export type Intent = 'resume' | 'job_tracker' | 'salary' | 'cover_letter' | 'interview' | 'general'

export const INTENTS: readonly Intent[] = ['resume', 'job_tracker', 'salary', 'cover_letter', 'interview', 'general']

// Allowlist of internal destinations. Never build a redirect from user input.
export const INTENT_DESTINATION: Record<Intent, string> = {
  resume: '/resume',
  job_tracker: '/tracker',
  salary: '/recruiter',
  cover_letter: '/tools/cover-letter',
  interview: '/tools/interview-coach',
  general: '/dashboard',
}

export function parseIntent(value: string | null | undefined): Intent | null {
  return INTENTS.includes(value as Intent) ? (value as Intent) : null
}

// Maps a public landing page path to the intent it represents.
export function intentForPath(pathname: string): Intent | null {
  const p = pathname.toLowerCase()
  if (p.startsWith('/resume-builder') || p.startsWith('/resume-coach') || p.includes('resume')) return 'resume'
  if (p.startsWith('/job-tracker')) return 'job_tracker'
  if (p.startsWith('/cover-letter') || p.includes('cover-letter')) return 'cover_letter'
  if (p.includes('interview')) return 'interview'
  if (p.startsWith('/worth') || p.includes('salary') || p.includes('paycheck') || p.includes('negotiat') || p.includes('counter-offer') || p.includes('raise')) return 'salary'
  return null
}

// Only same-site relative paths are ever allowed as a redirect target.
export function safeInternalPath(path: string | null | undefined, fallback = '/dashboard'): string {
  if (!path || typeof path !== 'string') return fallback
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\') || /[\u0000-\u001f]/.test(path)) return fallback
  if (/^\/[a-z][a-z0-9+.-]*:/i.test(path)) return fallback
  return path
}

export function destinationForIntent(intent: Intent | null | undefined): string {
  return intent ? INTENT_DESTINATION[intent] : INTENT_DESTINATION.general
}

const KEY = 'hayven_acq'

export interface AcquisitionRecord {
  intent: Intent | null
  landing: string
  source: string
  firstSeen: number
}

function read(): AcquisitionRecord | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as AcquisitionRecord) : null
  } catch {
    return null
  }
}

function write(rec: AcquisitionRecord) {
  try { localStorage.setItem(KEY, JSON.stringify(rec)) } catch { /* storage unavailable */ }
}

function sourceFromEnvironment(): string {
  try {
    const params = new URLSearchParams(window.location.search)
    const utm = params.get('utm_source')
    if (utm) return utm.slice(0, 40).toLowerCase()
    if (document.referrer) {
      const host = new URL(document.referrer).hostname.replace(/^www\./, '')
      if (host && !host.endsWith('gethayven.com')) {
        if (/google\./.test(host)) return 'google'
        if (/bing\./.test(host)) return 'bing'
        if (/chatgpt|openai|perplexity|claude\.ai/.test(host)) return 'ai_search'
        return host.slice(0, 40)
      }
    }
  } catch { /* ignore */ }
  return 'direct'
}

// Call on public landing pages. Keeps the first-touch landing page and source; updates the intent.
export function captureAcquisition(pathname: string, explicitIntent?: Intent | null): AcquisitionRecord {
  const existing = read()
  const intent = explicitIntent ?? intentForPath(pathname) ?? existing?.intent ?? null
  const rec: AcquisitionRecord = {
    intent,
    landing: existing?.landing ?? pathname.slice(0, 80),
    source: existing?.source ?? sourceFromEnvironment(),
    firstSeen: existing?.firstSeen ?? Date.now(),
  }
  write(rec)
  return rec
}

export function getAcquisition(): AcquisitionRecord | null {
  return read()
}

export function setIntent(intent: Intent) {
  const existing = read()
  write({
    intent,
    landing: existing?.landing ?? '',
    source: existing?.source ?? 'direct',
    firstSeen: existing?.firstSeen ?? Date.now(),
  })
}

export function clearIntent() {
  const existing = read()
  if (existing) write({ ...existing, intent: null })
}
