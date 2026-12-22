import { NextRequest, NextResponse } from 'next/server'
import PDFDocument from 'pdfkit'
import { Writable } from 'stream'
import fs from 'fs'
import path from 'path'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { proGateResponse } from '@/lib/entitlements/server'
import { clean, isSectionHeading, parseResume, findResumeStart, findResumeEnd } from '@/lib/resume-pdf-parse'

export const runtime = 'nodejs'
export const maxDuration = 30

const W = 612 - 52 - 52

type FallbackHeader = { name?: string | null; email?: string | null }

// Ligatures ("fi", "ti", "fl") are drawn as single glyphs; some ATS text extractors then drop those letters
// ("Marketng"). Plain letters read the same everywhere and look identical at resume sizes.
const NO_LIGATURES = { liga: false, clig: false, dlig: false }

function renderOnce(content: string, sc: number, fallback: FallbackHeader = {}): Promise<{ buffer: Buffer; pages: number }> {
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
    // Apply NO_LIGATURES to every text call: text(str, options) and text(str, x, y, options).
    const rawText = doc.text.bind(doc) as (...args: unknown[]) => typeof doc
    ;(doc as unknown as { text: (...args: unknown[]) => typeof doc }).text = (...args: unknown[]) => {
      const last = args[args.length - 1]
      if (args.length > 1 && last && typeof last === 'object') args[args.length - 1] = { features: NO_LIGATURES, ...(last as object) }
      else args.push({ features: NO_LIGATURES })
      return rawText(...args)
    }
    doc.pipe(sink)
    doc.on('pageAdded', () => { pages++ })
    sink.on('finish', () => resolve({ buffer: Buffer.concat(chunks), pages }))
    sink.on('error', reject)
    doc.on('error', reject)

    const { lines, nameLines, contactLines, sections } = parseResume(content)
    // The AI sometimes leaves out the name and contact block (or strips its placeholders). The account's own
    // name and email are a safe header, so the PDF never starts with a bare section.
    if (nameLines.length === 0 && contactLines.length === 0) {
      const name = fallback.name?.trim()
      if (name) nameLines.push(name)
      if (fallback.email) contactLines.push(fallback.email)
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
            if (next && !/^[-•*▪‣]/.test(next) && !isSectionHeading(next) && !DATE_RANGE_RE.test(next) && !next.startsWith('**')) {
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
async function renderToPDFBuffer(content: string, fallback: FallbackHeader = {}): Promise<Buffer> {
  let last: { buffer: Buffer; pages: number } | null = null
  for (const sc of [1, 0.96, 0.92, 0.88, 0.84]) {
    last = await renderOnce(content, sc, fallback)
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
      const parsed = parseResume(content)
      return NextResponse.json({ startIdx, endIdx, firstLine: clean(allLines[startIdx] ?? ''), lastLine: clean(allLines[endIdx - 1] ?? ''), nameLines: parsed.nameLines, contactLines: parsed.contactLines, sections: parsed.sections.map(s => s.heading) })
    }

    // The signed-in user's own name and email, used only when the resume has no header of its own.
    const { data: profile } = await createServiceClient().from('profiles').select('name').eq('id', user.id).maybeSingle()
    const fallback: FallbackHeader = { name: profile?.name || (user.user_metadata?.full_name as string | undefined) || null, email: user.email ?? null }

    const buffer = await renderToPDFBuffer(content, fallback)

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
