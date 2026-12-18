import { NextRequest, NextResponse } from 'next/server'
import PDFDocument from 'pdfkit'
import { Writable } from 'stream'
import fs from 'fs'
import path from 'path'
import { createClient } from '@/lib/supabase/server'
import { proGateResponse } from '@/lib/entitlements/server'

export const runtime = 'nodejs'
export const maxDuration = 30

const SECTION_RE = /^(EXPERIENCE|WORK EXPERIENCE|WORK HISTORY|ADDITIONAL EXPERIENCE|PROFESSIONAL EXPERIENCE|RELEVANT EXPERIENCE|EDUCATION|EDUCATION & CERTIFICATIONS|EDUCATION AND CERTIFICATIONS|SKILLS|TECHNICAL SKILLS|CORE COMPETENCIES|SUMMARY|PROFESSIONAL SUMMARY|CAREER SUMMARY|EXECUTIVE SUMMARY|OBJECTIVE|CAREER OBJECTIVE|PROJECTS|NOTABLE PROJECTS|CERTIFICATIONS|LICENSES|LICENSES & CERTIFICATIONS|AWARDS|AWARDS & RECOGNITION|VOLUNTEER|VOLUNTEER EXPERIENCE|COMMUNITY INVOLVEMENT|LANGUAGES|INTERESTS|CONTACT|PUBLICATIONS|REFERENCES|AFFILIATIONS|PROFESSIONAL AFFILIATIONS)\s*:?\s*$/i

const W = 612 - 52 - 52

function clean(s: string) {
  return s.replace(/\*\*/g, '').replace(/^#+\s*/, '').trim()
}

// AI preamble lines: full sentences, verb openers, or end with colon/punctuation
const PREAMBLE_RE = /^(here|i've|i have|i've|below|this|the following|please|note|as requested|sure|absolutely|great|of course)/i

function isPreambleLine(s: string): boolean {
  if (!s) return false
  if (PREAMBLE_RE.test(s)) return true
  if (/[.!?]\s*$/.test(s) && s.length > 50) return true
  if (s === '---' || s === '—') return true
  return false
}

// Find where the actual resume starts — skip AI preamble lines.
function findResumeStart(lines: string[]): number {
  for (let i = 0; i < lines.length; i++) {
    const c = clean(lines[i])
    if (!SECTION_RE.test(c)) continue
    let start = i
    for (let j = i - 1; j >= 0; j--) {
      const c2 = clean(lines[j])
      if (!c2) continue
      if (isPreambleLine(c2)) break
      start = j
    }
    return start
  }
  return 0
}

// AI conversational lines that follow the resume
const CHAT_TAIL_RE = /^(download|you'?ll|you'?ve|you now|grab it|you're|when you'?re|that resume|that'?s your|the pdf|here's where|give me \d|want to run|say the word|on your plate|worth far|every year|the real money|i'll play|ready when|what changed|here'?s what|changes made|why i|i made|i updated|i rewrote|i restructured|key changes|here are the|what i changed|the changes|now —|now,|two things|before you start|it'?s also|right below|so you can|your export|resume vault|this resume|your resume is|feel free|let me know|want me to|should i |if you want|if you'?d like|next step|from here|moving forward|any questions|questions\?|good luck|best of luck|ready to|this version|your updated|i recommend|i suggest|my recommendation|one more|a few more|couple more|worth noting|important to|keep in mind|don't forget|make sure to|be sure to|when applying|as you apply|before sending|tailored for|optimized for|designed to|this should|this will)/i

// Returns true if a line is clearly resume content (not AI chat).
function looksLikeResumeContent(c: string): boolean {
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
function findResumeEnd(lines: string[]): number {
  // Find the last recognized section heading
  let lastSectionIdx = -1
  for (let i = 0; i < lines.length; i++) {
    if (SECTION_RE.test(clean(lines[i]))) lastSectionIdx = i
  }

  // Scan backward from end, stopping at the last line that looks like resume content
  const scanFrom = lastSectionIdx >= 0 ? lastSectionIdx : 0
  for (let i = lines.length - 1; i > scanFrom; i--) {
    const c = clean(lines[i])
    if (!c) continue
    if (isPreambleLine(c) || CHAT_TAIL_RE.test(c)) continue
    if (looksLikeResumeContent(c)) return i + 1
    // Line doesn't look like resume content — keep scanning backward
  }

  // Fall back: include up through the last section heading itself
  return lastSectionIdx >= 0 ? lastSectionIdx + 1 : lines.length
}

function renderOnce(content: string, sc: number): Promise<{ buffer: Buffer; pages: number }> {
  return new Promise((resolve, reject) => {
    let pages = 1
    const doc = new PDFDocument({
      size: 'LETTER',
      margins: { top: 36, bottom: 36, left: 52, right: 52 },
    })

    const chunks: Buffer[] = []
    const sink = new Writable({
      write(chunk: Buffer, _enc: BufferEncoding, cb: () => void) {
        chunks.push(chunk)
        cb()
      },
    })
    let FR = 'Helvetica'
    let FB = 'Helvetica-Bold'
    try {
      const dir = path.join(process.cwd(), 'public', 'fonts')
      doc.registerFont('CarlitoR', fs.readFileSync(path.join(dir, 'Carlito-Regular.ttf')))
      doc.registerFont('CarlitoB', fs.readFileSync(path.join(dir, 'Carlito-Bold.ttf')))
      FR = 'CarlitoR'
      FB = 'CarlitoB'
    } catch {}
    doc.pipe(sink)
    doc.on('pageAdded', () => { pages++ })
    sink.on('finish', () => resolve({ buffer: Buffer.concat(chunks), pages }))
    sink.on('error', reject)
    doc.on('error', reject)

    const allLines = content.split('\n')
    const startIdx = findResumeStart(allLines)
    const endIdx = findResumeEnd(allLines)
    const lines = allLines.slice(startIdx, endIdx)

    const CONTACT_RE = /[@·•]|linkedin|github|http|\.com|\+?[\d\s\-().]{7,}/i
    const DATE_RE = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d{4}|present|current)\b/i

    type Section = { heading: string; lines: string[] }
    const nameLines: string[] = []
    const contactLines: string[] = []
    const sections: Section[] = []
    let cur: Section | null = null
    let headerDone = false

    for (const rawLine of lines) {
      const c = clean(rawLine)
      if (!c || c === '---' || c === '—') continue

      if (!headerDone) {
        if (SECTION_RE.test(c)) {
          headerDone = true
          cur = { heading: c.toUpperCase().replace(/:$/, ''), lines: [] }
          sections.push(cur)
          continue
        }
        if (CONTACT_RE.test(c) || DATE_RE.test(c)) contactLines.push(c)
        else nameLines.push(c)
        continue
      }

      if (SECTION_RE.test(c)) {
        cur = { heading: c.toUpperCase().replace(/:$/, ''), lines: [] }
        sections.push(cur)
        continue
      }
      cur?.lines.push(rawLine)
    }

    // ── Render header ──────────────────────────────────────────────────────────
    if (nameLines.length > 0) {
      doc.font(FB).fontSize(21 * sc).fillColor('#1a1a1a').text(nameLines[0], { align: 'center', width: W })
      doc.moveDown(0.1 * sc)
    }
    if (nameLines.length > 1) {
      doc.font(FR).fontSize(11 * sc).fillColor('#444').text(nameLines.slice(1).join(' · '), { align: 'center', width: W })
    }
    if (contactLines.length > 0) {
      doc.font(FR).fontSize(10 * sc).fillColor('#444')
      const contactText = contactLines
        .flatMap(l => l.split(/\s{2,}|[|·•]/).map(s => s.trim()).filter(Boolean))
        .join('   |   ')
      doc.text(contactText, { align: 'center', width: W, lineGap: 2 })
      doc.moveDown(0.4 * sc)
    }

    // If no structured sections found, just dump content as body text
    if (sections.length === 0) {
      doc.moveDown(0.5 * sc)
      doc.font(FR).fontSize(10 * sc).fillColor('#1a1a1a')
      for (const rawLine of lines) {
        const c = clean(rawLine)
        if (!c) { doc.moveDown(0.3 * sc); continue }
        if (/^[-•*▪‣]/.test(c)) {
          doc.text('•  ' + c.replace(/^[-•*▪‣]\s*/, ''), { width: W, lineGap: 1 })
        } else {
          doc.text(c, { width: W, lineGap: 1 })
        }
      }
      doc.end()
      return
    }

    // ── Render sections ────────────────────────────────────────────────────────
    const DATE_RANGE_RE = /(.+?)\s{2,}(.+?\d{4}.*)$|(.+?)\s*\|\s*(.+)$|(.+?)\s+((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{4}.*)$/i

    for (const section of sections) {
      doc.moveDown(0.8 * sc)
      doc.font(FB).fontSize(10 * sc).fillColor('#1a1a1a')
        .text(section.heading.replace(/\*\*/g, ''))
      const y = doc.y + 1
      doc.moveTo(52, y).lineTo(52 + W, y).lineWidth(0.75).strokeColor('#d0d0d0').stroke()
      doc.moveDown(0.4 * sc)

      const isSkills = /SKILL/i.test(section.heading)
      const isSummary = /SUMMARY|OBJECTIVE/i.test(section.heading)

      let i = 0
      while (i < section.lines.length) {
        const rawLine = section.lines[i]
        const c = clean(rawLine)
        if (!c) { i++; continue }

        // Bullet
        if (/^[-•*▪‣]/.test(c) || /^\s{2,}[-•*]/.test(rawLine)) {
          const text = c.replace(/^[-•*▪‣]\s*/, '')
          const bulletY = doc.y
          doc.font(FR).fontSize(10 * sc).fillColor('#1a1a1a')
            .text('•', 52, bulletY, { width: 12, lineGap: 2 })
          doc.text(text, 64, bulletY, { width: W - 12, lineGap: 2 })
          doc.x = 52
          i++; continue
        }

        // Skills
        if (isSkills) {
          // Handle "Category: skill1, skill2" or "**Category:** skill1 · skill2"
          const colonMatch = /^(\*{0,2})([^:]+?)\*{0,2}:\s*(.+)$/.exec(c)
          if (colonMatch) {
            const label = colonMatch[2].trim()
            const rest = colonMatch[3].trim()
            const skillList = rest.split(/[,|·•]+/).map(s => s.trim()).filter(Boolean)
            doc.font(FB).fontSize(10 * sc).fillColor('#1a1a1a')
            const labelWidth = doc.widthOfString(label + ': ')
            doc.text(label + ': ', { continued: true, lineGap: 2 })
            doc.font(FR).fontSize(10 * sc).fillColor('#1a1a1a')
              .text(skillList.join(', '), { lineGap: 2, width: W - labelWidth })
            i++; continue
          }
          const skills = c.split(/[,|·•]+/).map(s => s.trim()).filter(Boolean)
          if (skills.length > 1) {
            doc.font(FR).fontSize(10 * sc).fillColor('#1a1a1a').text(skills.join(', '), { lineGap: 2, width: W })
            i++; continue
          }
        }

        // Summary paragraph
        if (isSummary) {
          doc.font(FR).fontSize(10 * sc).fillColor('#1a1a1a').text(c, { width: W, lineGap: 2 })
          i++; continue
        }

        // Entry with date range — bold only the job title, regular for company & date
        const dateMatch = DATE_RANGE_RE.exec(c)
        if (dateMatch) {
          const titleAndRest = (dateMatch[1] || dateMatch[3] || dateMatch[5] || '').trim()
          const date = (dateMatch[2] || dateMatch[4] || dateMatch[6] || '').trim()
          // Add space before each job entry (except the very first line in the section)
          if (i > 0) doc.moveDown(0.6 * sc)
          // Split on em dash to separate bold job title from regular company name
          const emDashIdx = titleAndRest.indexOf(' — ')
          const jobTitle = emDashIdx >= 0 ? titleAndRest.slice(0, emDashIdx) : titleAndRest
          const companyPart = emDashIdx >= 0 ? titleAndRest.slice(emDashIdx) : ''
          const datePart = date ? ` | ${date}` : ''
          const regularSuffix = companyPart + datePart
          // Render bold title then regular suffix inline
          doc.font(FB).fontSize(10 * sc).fillColor('#1a1a1a')
            .text(jobTitle + (regularSuffix ? '' : ''), { continued: !!regularSuffix, width: W, lineGap: 2 })
          if (regularSuffix) {
            doc.font(FR).fontSize(10 * sc).fillColor('#1a1a1a')
              .text(regularSuffix, { lineGap: 2 })
          }
          doc.fontSize(10 * sc) // reset for subsequent lines
          // Look ahead for subtitle
          if (i + 1 < section.lines.length) {
            const next = clean(section.lines[i + 1])
            if (next && !/^[-•*▪‣]/.test(next) && !SECTION_RE.test(next) && !DATE_RANGE_RE.test(next) && !next.startsWith('**')) {
              i++
              doc.font(FR).fontSize(9.5 * sc).fillColor('#444').text(clean(section.lines[i]), { width: W, lineGap: 1 })
            }
          }
          i++; continue
        }

        // Bold-only line
        if (/^\*\*/.test(rawLine.trim())) {
          doc.font(FB).fontSize(10 * sc).fillColor('#1a1a1a').text(c, { width: W })
          i++; continue
        }

        // Fallback
        doc.font(FR).fontSize(10 * sc).fillColor('#1a1a1a').text(c, { width: W, lineGap: 1 })
        i++
      }
    }

    doc.end()
  })
}


// Shrink spacing/type a little at a time until the resume fits on one page.
async function renderToPDFBuffer(content: string): Promise<Buffer> {
  let last: { buffer: Buffer; pages: number } | null = null
  for (const sc of [1, 0.96, 0.92, 0.88, 0.84]) {
    last = await renderOnce(content, sc)
    if (last.pages <= 1) break
  }
  return last!.buffer
}

export async function POST(req: NextRequest) {
  try {
    // PDF download is a Pro feature. Enforced here, not just in the UI.
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const gate = await proGateResponse(user.id, 'resume_download')
    if (gate) return gate

    const body = await req.json()
    const { content } = body as { content: string }

    if (!content || typeof content !== 'string') {
      return NextResponse.json({ error: 'No content provided' }, { status: 400 })
    }
    if (content.length > 40000) {
      return NextResponse.json({ error: 'Content too long' }, { status: 413 })
    }

    // Debug: return parse info if ?debug=1
    const url = new URL(req.url)
    if (url.searchParams.get('debug') === '1') {
      const allLines = content.split('\n')
      const startIdx = findResumeStart(allLines)
      const endIdx = findResumeEnd(allLines)
      const lines = allLines.slice(startIdx, endIdx)
      const CONTACT_RE = /[@·•]|linkedin|github|http|\.com|\+?[\d\s\-().]{7,}/i
      const DATE_RE = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d{4}|present|current)\b/i
      const nameLines: string[] = [], contactLines: string[] = [], sections: string[] = []
      let cur: string | null = null, headerDone = false
      for (const rawLine of lines) {
        const c = clean(rawLine)
        if (!c || c === '---' || c === '—') continue
        if (!headerDone) {
          if (SECTION_RE.test(c)) { headerDone = true; cur = c.toUpperCase(); sections.push(cur + '(0L)'); continue }
          if (CONTACT_RE.test(c) || DATE_RE.test(c)) contactLines.push(c)
          else nameLines.push(c)
          continue
        }
        if (SECTION_RE.test(c)) { cur = c.toUpperCase(); sections.push(cur); continue }
      }
      return NextResponse.json({ startIdx, endIdx, firstLine: clean(allLines[startIdx] ?? ''), lastLine: clean(allLines[endIdx - 1] ?? ''), nameLines, contactLines, sections, preview: content.slice(0, 800) })
    }

    const buffer = await renderToPDFBuffer(content)

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="resume-hayven.pdf"',
        'Content-Length': buffer.length.toString(),
      },
    })
  } catch (err) {
    console.error('export-resume-pdf error:', err)
    return NextResponse.json({ error: 'Failed to generate PDF.' }, { status: 500 })
  }
}
