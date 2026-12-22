// Guardrails that keep generated resume content truthful.
// Pure (no imports) so it can be tested. Two layers: prompt rules, plus a deterministic numeric validator
// that does not depend on the model obeying the prompt.

export const FACTUAL_ACCURACY_RULES = `FACTUAL ACCURACY (non-negotiable):
- Use ONLY facts the user supplied in their resume or messages. Never invent or embellish anything.
- Never invent: revenue, performance metrics, quota attainment, percentages, retention or satisfaction figures, client counts, responsibilities, management experience, employment dates, job titles, certifications, software proficiency, promotions, degrees, technical capabilities, account or renewal ownership, or any other experience.
- Copy every number EXACTLY as written. Never turn "35" into "35+", "about 30" into "30", or round, inflate, or add qualifiers such as "over", "consistently", or "+".
- Do not turn occasional work into consistent performance, or collaboration into ownership.
- You MAY improve grammar, clarity, structure, action verbs, tone, relevance, and how transferable skills are positioned, and add keywords ONLY when they are supported by the user's actual experience.
- If an important metric or qualification is missing, ask the user for it. Only in example bullets during coaching (never in a complete resume) may you mark it as "[Add your real number here]". Never fill it in yourself.
- Keep what is verified (from the user) separate from suggestions that need the user's confirmation.`

export interface UnsupportedClaim {
  token: string
  reason: 'not_in_source' | 'plus_added'
}

// Numbers that matter for fact-checking: percentages, money, k/m/b suffixes, "+" forms, years, and numbers >= 10.
// Single digits are ignored (list numbering, "3 bullets", etc.).
const NUMERIC = /\$?\d[\d,]*(?:\.\d+)?\s?(?:%|[kKmMbB]\b|x\b)?\+?/g

function normalize(raw: string): { base: string; hadPlus: boolean } | null {
  const hadPlus = raw.trim().endsWith('+')
  const cleaned = raw.trim().replace(/\+$/, '').replace(/,/g, '').replace(/\s+/g, '').toLowerCase()
  const digits = cleaned.replace(/[^0-9.]/g, '')
  if (!digits) return null
  const hasUnit = /[%$kmbx]/.test(cleaned)
  const value = parseFloat(digits)
  if (!hasUnit && !hadPlus && value < 10) return null // ignore single digits without a unit
  return { base: cleaned, hadPlus }
}

export function extractNumericClaims(text: string): { base: string; hadPlus: boolean; raw: string }[] {
  const out: { base: string; hadPlus: boolean; raw: string }[] = []
  for (const m of text.matchAll(NUMERIC)) {
    const n = normalize(m[0])
    if (n) out.push({ ...n, raw: m[0].trim() })
  }
  return out
}

// Finds numeric claims in `output` that the user's own words (`source`) do not support.
export function findUnsupportedClaims(source: string, output: string): UnsupportedClaim[] {
  const supported = new Map<string, boolean>() // base -> source had a "+" on it
  for (const c of extractNumericClaims(source)) {
    supported.set(c.base, (supported.get(c.base) ?? false) || c.hadPlus)
  }
  const flagged: UnsupportedClaim[] = []
  const seen = new Set<string>()
  for (const c of extractNumericClaims(output)) {
    const key = `${c.base}:${c.hadPlus}`
    if (seen.has(key)) continue
    seen.add(key)
    if (!supported.has(c.base)) {
      flagged.push({ token: c.raw, reason: 'not_in_source' })
    } else if (c.hadPlus && !supported.get(c.base)) {
      flagged.push({ token: c.raw, reason: 'plus_added' })
    }
  }
  return flagged
}

export function buildCorrectionInstruction(claims: UnsupportedClaim[]): string {
  const list = claims
    .map(c => (c.reason === 'plus_added' ? `"${c.token}" (the user did not say "+": use the exact number)` : `"${c.token}" (not provided by the user)`))
    .join('; ')
  return `Your previous draft contains figures the user never provided: ${list}. Rewrite it so every number matches the user's own words exactly. Where a metric is missing, write "[Add your real number here]" instead of inventing one. Do not add anything else.`
}

export function formatVerificationNote(claims: UnsupportedClaim[]): string {
  const items = claims.map(c => `"${c.token}"`).join(', ')
  return `\n\n**Please verify before you use this:** these figures were not in what you gave me: ${items}. Replace them with your real numbers or remove them.`
}

// Rough check for "this reply is a complete resume document" (used to gate full rewrites for free users).
const SECTION_WORDS = /^(?:\*\*|#+\s*)?(summary|professional summary|experience|work experience|professional experience|education|skills|certifications|projects|core competencies)\b/gim

// A dated role or school line: "Deel | Associate CSM | Aug 2025 – Present", "Title — Company   2019 – 2022".
const ENTRY_LINE = /^(?!\s*[-•*▪]).*(?:\||—|\s{2,}).*\b(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{4}\s*[–—-]\s*(?:\d{4}|present|current))\b/i

export function looksLikeFullResume(text: string): boolean {
  const sections = new Set<string>()
  for (const m of text.matchAll(SECTION_WORDS)) sections.add(m[1].toLowerCase())
  const bullets = (text.match(/^\s*[-•*▪]\s+\S/gm) ?? []).length
  const entries = text.split('\n').filter(l => ENTRY_LINE.test(l.trim())).length
  // A short resume (few bullets) is still a complete resume when it has dated roles.
  return sections.size >= 3 && (bullets >= 4 || (entries >= 1 && bullets + entries >= 3))
}

// What a free user may see of a full resume: the header, the summary and the first role.
export function resumePreview(text: string, maxLines = 14): string {
  const lines = text.split('\n')
  const out: string[] = []
  let sectionsSeen = 0
  let rolesSeen = 0
  for (const line of lines) {
    if (/^(?:\*\*|#+\s*)?(experience|work experience|professional experience|education|skills|certifications|projects|core competencies)\b/i.test(line.trim())) {
      sectionsSeen++
      if (sectionsSeen >= 2) break
    }
    // Only the first role: stop at the second dated role line.
    if (ENTRY_LINE.test(line.trim())) {
      rolesSeen++
      if (rolesSeen >= 2) break
    }
    out.push(line)
    if (out.length >= maxLines) break
  }
  return out.join('\n').trim()
}
