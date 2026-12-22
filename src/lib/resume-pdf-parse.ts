// Pure parsing for the resume PDF export: finds where the resume starts and ends inside an AI chat reply,
// recognizes section headings, and splits the header from the sections. No PDF or network code here.

export const SECTION_RE = /^(EXPERIENCE|WORK EXPERIENCE|WORK HISTORY|ADDITIONAL EXPERIENCE|PROFESSIONAL EXPERIENCE|RELEVANT EXPERIENCE|EDUCATION|EDUCATION & CERTIFICATIONS|EDUCATION AND CERTIFICATIONS|SKILLS|TECHNICAL SKILLS|CORE COMPETENCIES|SUMMARY|PROFESSIONAL SUMMARY|CAREER SUMMARY|EXECUTIVE SUMMARY|OBJECTIVE|CAREER OBJECTIVE|PROJECTS|NOTABLE PROJECTS|CERTIFICATIONS|LICENSES|LICENSES & CERTIFICATIONS|AWARDS|AWARDS & RECOGNITION|VOLUNTEER|VOLUNTEER EXPERIENCE|COMMUNITY INVOLVEMENT|LANGUAGES|INTERESTS|CONTACT|PUBLICATIONS|REFERENCES|AFFILIATIONS|PROFESSIONAL AFFILIATIONS)\s*:?\s*$/i

const W = 612 - 52 - 52

// Common HTML entities the AI sometimes emits (e.g. "&nbsp;&nbsp;|&nbsp;&nbsp;" between a job and its dates).
const ENTITIES: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", mdash: '—', ndash: '–', bull: '•', middot: '·', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' }
export function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&([a-z0-9#]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m)
    .replace(/\u00a0/g, ' ')
}

export function clean(s: string) {
  return decodeEntities(s)
    .replace(/\*\*/g, '')
    .replace(/^#+\s*/, '')
    .replace(/\s*\|\s*/g, ' | ') // "Deel   |   Aug 2025" -> "Deel | Aug 2025"
    .trim()
}

// Headings the fixed list misses, such as "GROWTH & MARKETING PROJECTS": an ALL-CAPS line that names a resume section.
const HEADING_WORD_RE = /\b(EXPERIENCE|HISTORY|EMPLOYMENT|PROJECTS?|SKILLS|COMPETENCIES|EDUCATION|SUMMARY|PROFILE|OBJECTIVE|CERTIFICATIONS?|LICENSES?|AWARDS|HONORS|ACHIEVEMENTS|VOLUNTEER(ING)?|LEADERSHIP|ACTIVITIES|PUBLICATIONS|LANGUAGES|INTERESTS|TRAINING|COURSEWORK|AFFILIATIONS|REFERENCES)\b/
export function isSectionHeading(c: string): boolean {
  if (SECTION_RE.test(c)) return true
  const t = c.replace(/:$/, '').trim()
  return t.length >= 4 && t.length <= 50 && !/\d/.test(t) && /[A-Z]/.test(t) && t === t.toUpperCase() && HEADING_WORD_RE.test(t)
}

// AI preamble lines: full sentences, verb openers, or end with colon/punctuation
const PREAMBLE_RE = /^(here|i've|i have|i’ve|below|this|the following|please|note|as requested|sure|absolutely|great|of course|okay|ok[,!. ]|alright|perfect|got it|done[,!. ]|thanks|your (updated|new|revised|rewritten|resume))/i

export function isPreambleLine(s: string): boolean {
  if (!s) return false
  if (PREAMBLE_RE.test(s)) return true
  if (/[.!?]\s*$/.test(s) && s.length > 50) return true
  if (s === '---' || s === '—') return true
  return false
}

// Find where the actual resume starts — skip AI preamble lines.
export function findResumeStart(lines: string[]): number {
  for (let i = 0; i < lines.length; i++) {
    const c = clean(lines[i])
    if (!isSectionHeading(c)) continue
    // Walk back over the header and summary. A long summary sentence is resume text, so stop only at real chat:
    // a lead-in ("Here's your updated resume:"), Sarah speaking ("I've tightened…"), or a "---" separator.
    let start = i
    for (let j = i - 1; j >= 0; j--) {
      const c2 = clean(lines[j])
      if (!c2) continue
      if (PREAMBLE_RE.test(c2) || isChatLine(c2) || c2 === '---' || c2 === '—') break
      start = j
    }
    return start
  }
  return 0
}

// AI conversational lines that follow the resume
export const CHAT_TAIL_RE = /^(download|you'?ll|you'?ve|you now|grab it|you're|when you'?re|that resume|that'?s your|the pdf|here's where|give me \d|want to run|say the word|on your plate|worth far|every year|the real money|i'll play|ready when|what changed|here'?s what|changes made|why i|i made|i updated|i rewrote|i restructured|key changes|here are the|what i changed|the changes|now —|now,|two things|before you start|it'?s also|right below|so you can|your export|resume vault|this resume|your resume is|feel free|let me know|want me to|should i |if you want|if you'?d like|next step|from here|moving forward|any questions|questions\?|good luck|best of luck|ready to|this version|your updated|i recommend|i suggest|my recommendation|one more|a few more|couple more|worth noting|important to|keep in mind|don't forget|make sure to|be sure to|when applying|as you apply|before sending|tailored for|optimized for|designed to|this should|this will)/i

// Returns true if a line is clearly resume content (not AI chat).
// Sarah speaking in her own voice, or a long lead-in that ends in a colon, is chat — not resume text.
export function isChatLine(c: string): boolean {
  // App notes appended to a reply are italic markdown ("_This reply hit the length limit…_"), never resume text.
  if (/^_[^_].*_$/.test(c)) return true
  if (/^(I|I'm|I've|I'll|I'd|I’m|I’ve|I’ll|I’d|We|We've|We’ve|Let's|Let’s)\b/.test(c)) return true
  if (/:\s*$/.test(c) && c.length > 40 && !isSectionHeading(c)) return true
  return false
}

export function looksLikeResumeContent(c: string): boolean {
  if (isChatLine(c)) return false
  if (/^[•\-*▪‣]/.test(c)) return true       // bullet point
  // Skill list: requires 3+ items separated by · (not just any line with ·)
  if (/\S.*·.*\S.*·.*\S/.test(c)) return true
  if (/^[A-Za-z][A-Za-z &/]{0,30}:\s*[^.!?]+,[^.!?]+$/.test(c)) return true // "Category: a, b, c" skills
  if (/ — /.test(c) && !/[.!?]\s*$/.test(c)) return true // "Degree — School"
  if (/\$|%|\d+[KkMm]/.test(c)) return true   // metrics
  if (/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d{4}|present|current)\b/i.test(c)) return true // dates
  // Short lines without sentence-ending punctuation = likely job titles / company names
  // But exclude lines with conversational trigger words (I, you, your, here, there, it's, that's)
  if (
    c.length < 70 &&
    !/[.!?:]\s*$/.test(c) &&
    !/\b(you|your|i |we |it'?s|that'?s|here'?s|there'?s|now|when|before|after|so |if |and |also|saved|button|export|session|message|vault|below|above|see |look|feel)\b/i.test(c)
  ) return true
  return false
}

// Find where the resume ends — anchored to the last section heading.
export function findResumeEnd(input: string[]): number {
  let lines = input
  // Find the last recognized section heading
  let lastSectionIdx = -1
  for (let i = 0; i < lines.length; i++) {
    if (isSectionHeading(clean(lines[i]))) lastSectionIdx = i
  }

  // Everything after Sarah starts talking again is chat, even bullets ("- Your phone number").
  const scanFrom = lastSectionIdx >= 0 ? lastSectionIdx : 0
  for (let i = scanFrom + 1; i < lines.length; i++) {
    const c = clean(lines[i])
    if (c && (isChatLine(c) || CHAT_TAIL_RE.test(c))) { lines = lines.slice(0, i); break }
  }

  // Scan backward from end, stopping at the last line that looks like resume content
  for (let i = lines.length - 1; i > scanFrom; i--) {
    const c = clean(lines[i])
    if (!c) continue
    if (isPreambleLine(c) || CHAT_TAIL_RE.test(c) || isChatLine(c)) continue
    if (looksLikeResumeContent(c)) return i + 1
    // Line doesn't look like resume content — keep scanning backward
  }

  // Fall back: include up through the last section heading itself
  return lastSectionIdx >= 0 ? lastSectionIdx + 1 : lines.length
}


export const CONTACT_RE = /[@·•]|linkedin|github|http|\.com|\+?[\d\s\-().]{7,}/i
const HEADER_DATE_RE = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d{4}|present|current)\b/i
// "Austin, TX" or "Denver, Colorado" on its own line is part of the contact block.
const CITY_RE = /^[A-Z][A-Za-z .'-]+,\s*[A-Z][A-Za-z]{1,}\b/
// Section kinds that render without a heading, as the paragraph under the contact line.
const SUMMARY_HEADING_RE = /^(PROFESSIONAL |CAREER |EXECUTIVE )?(SUMMARY|PROFILE|OBJECTIVE|ABOUT( ME)?)$/

export type ResumeSection = { heading: string; lines: string[] }
export type ResumeHeader = { name: string | null; role: string | null; contacts: string[] }
export type ParsedResume = {
  lines: string[]
  nameLines: string[]
  contactLines: string[]
  header: ResumeHeader
  summary: string[]
  sections: ResumeSection[]
}

function isContactLine(c: string): boolean {
  return CONTACT_RE.test(c) || CITY_RE.test(c) || (HEADER_DATE_RE.test(c) && c.length < 40)
}

// A short line that reads like a name or a headline, not a sentence.
function isShortLabel(c: string, max: number): boolean {
  return c.length <= max && !/[.!?:]$/.test(c) && c.split(/\s+/).length <= 10
}

// Splits the resume part of an AI reply into header (name, role, contact), summary paragraph and sections.
export function parseResume(content: string): ParsedResume {
  const allLines = content.split('\n')
  const lines = allLines.slice(findResumeStart(allLines), findResumeEnd(allLines))
  const nameLines: string[] = []
  const contactLines: string[] = []
  const header: ResumeHeader = { name: null, role: null, contacts: [] }
  const summary: string[] = []
  const sections: ResumeSection[] = []
  let cur: ResumeSection | null = null
  for (const rawLine of lines) {
    const c = clean(rawLine)
    if (!c || c === '---' || c === '—') continue
    if (isSectionHeading(c)) {
      const heading = c.toUpperCase().replace(/:$/, '')
      if (SUMMARY_HEADING_RE.test(heading)) { cur = { heading, lines: summary }; continue }
      cur = { heading, lines: [] }
      sections.push(cur)
      continue
    }
    if (cur) { cur.lines.push(rawLine); continue }
    // Before the first section: name, then an optional role/headline, contact details, and a summary paragraph.
    if (isContactLine(c)) { contactLines.push(c); header.contacts.push(...c.split(/\s*[|·•]\s*|\s{2,}/).map(s => s.trim()).filter(Boolean)); continue }
    if (!header.name && isShortLabel(c, 50)) { header.name = c; nameLines.push(c); continue }
    if (header.name && !header.role && summary.length === 0 && isShortLabel(c, 80)) { header.role = c; nameLines.push(c); continue }
    summary.push(rawLine)
  }
  return { lines, nameLines, contactLines, header, summary, sections }
}

const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?'
const DATE_TOKEN = `(?:${MONTH}\\s+\\d{4}|\\d{1,2}/\\d{4}|\\d{4}|present|current|now)`
const DATE_ONLY_RE = new RegExp(`^${DATE_TOKEN}(?:\\s*[–—-]\\s*${DATE_TOKEN})?$`, 'i')
const TRAILING_DATE_RE = new RegExp(`^(.+?)(?:\\s{2,}|,\\s*|\\s+)(${DATE_TOKEN}\\s*[–—-]\\s*${DATE_TOKEN}|${MONTH}\\s+\\d{4})$`, 'i')

export type EntryHeader = { left: string; date: string | null }

// Job and education lines, in any of the forms the AI writes:
//   "Deel | Associate CSM | Aug 2025 – Present"   (preferred)
//   "Associate CSM — Deel | Aug 2025 – Present"   (title first: turned into "Deel | Associate CSM")
//   "Associate CSM, Deel   Aug 2025 – Present"
// Returns null for lines that are not entry headers (bullets, sentences, plain lists).
export function parseEntryHeader(c: string): EntryHeader | null {
  if (/^[-•*▪‣]/.test(c) || /[.!?]$/.test(c) || c.length > 160) return null
  let parts = c.split(/\s*\|\s*/).map(s => s.trim()).filter(Boolean)
  let date: string | null = null
  if (parts.length > 1 && DATE_ONLY_RE.test(parts[parts.length - 1])) {
    date = parts.pop()!
  } else if (parts.length === 1) {
    const m = TRAILING_DATE_RE.exec(parts[0])
    if (m && !/[.!?]$/.test(m[1])) { parts = [m[1].replace(/[,–—-]\s*$/, '').trim()]; date = m[2] }
  }
  if (parts.length === 1) {
    const dash = parts[0].split(/\s+[—–]\s+/)
    if (dash.length === 2) parts = [dash[1], dash[0]] // "Title — Company" -> "Company | Title"
  }
  if (!date && parts.length < 2) return null
  return { left: parts.join('  |  '), date }
}
