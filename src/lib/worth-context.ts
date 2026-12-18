// Carries the salary-check result from the public calculator into signup and onboarding WITHOUT putting
// salary, role or location in a URL. Lives only in this browser tab's sessionStorage and is deleted once used.

export interface WorthContext {
  title: string
  location: string
  salary: number
  // The estimated market figures are recomputed after signup; only the user's own inputs are carried over.
}

const KEY = 'hayven_worth_context'

export function saveWorthContext(ctx: WorthContext) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ title: ctx.title.slice(0, 100), location: ctx.location.slice(0, 100), salary: Math.round(ctx.salary) })) } catch { /* storage unavailable */ }
}

export function takeWorthContext(): WorthContext | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    sessionStorage.removeItem(KEY)
    const v = JSON.parse(raw)
    if (typeof v?.title !== 'string' || typeof v?.salary !== 'number') return null
    return { title: v.title, location: typeof v.location === 'string' ? v.location : '', salary: v.salary }
  } catch {
    return null
  }
}
