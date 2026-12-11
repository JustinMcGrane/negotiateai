import { NextRequest, NextResponse } from 'next/server'
import PDFDocument from 'pdfkit'
import { Writable } from 'stream'

export const runtime = 'nodejs'
export const maxDuration = 30

const SECTION_RE = /^(EXPERIENCE|WORK EXPERIENCE|WORK HISTORY|EDUCATION|SKILLS|SUMMARY|PROFESSIONAL SUMMARY|OBJECTIVE|PROJECTS|CERTIFICATIONS|AWARDS|VOLUNTEER|LANGUAGES|INTERESTS|CONTACT|PUBLICATIONS|REFERENCES)\s*$/i

const W = 612 - 52 - 52 // usable width at 52pt margins

function clean(s: string) {
  return s.replace(/\*\*/g, '').replace(/^#+\s*/, '').trim()
}

function renderToPDFBuffer(content: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'LETTER',
      margins: { top: 44, bottom: 44, left: 52, right: 52 },
    })

    const chunks: Buffer[] = []
    const sink = new Writable({
      write(chunk: Buffer, _enc: BufferEncoding, cb: () => void) {
        chunks.push(chunk)
        cb()
      },
    })
    doc.pipe(sink)
    sink.on('finish', () => resolve(Buffer.concat(chunks)))
    sink.on('error', reject)
    doc.on('error', reject)

    const lines = content.split('\n')
    let headerDone = false
    let inSection = false

    const CONTACT_RE = /[@·•]|linkedin|github|http|\.com|\+?[\d\s\-().]{7,}/i
    const DATE_RE = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d{4}|present|current)\b/i

    // Collect header (name + contact) before first section
    const nameLines: string[] = []
    const contactLines: string[] = []
    type Section = { heading: string; lines: string[] }
    const sections: Section[] = []
    let cur: Section | null = null

    for (const rawLine of lines) {
      const c = clean(rawLine)
      if (!c) continue

      if (!headerDone) {
        if (SECTION_RE.test(c)) {
          headerDone = true
          cur = { heading: c.toUpperCase(), lines: [] }
          sections.push(cur)
          continue
        }
        if (CONTACT_RE.test(c) || DATE_RE.test(c)) contactLines.push(c)
        else nameLines.push(c)
        continue
      }

      if (SECTION_RE.test(c)) {
        cur = { heading: c.toUpperCase(), lines: [] }
        sections.push(cur)
        continue
      }
      cur?.lines.push(rawLine)
    }

    // ── Render header ──────────────────────────────────────────────────────────
    if (nameLines.length > 0) {
      doc.font('Helvetica-Bold').fontSize(22).fillColor('#1a1a1a').text(nameLines[0])
    }
    if (nameLines.length > 1) {
      doc.font('Helvetica').fontSize(11).fillColor('#444').text(nameLines.slice(1).join(' · '))
    }
    if (contactLines.length > 0) {
      doc.font('Helvetica').fontSize(9).fillColor('#555')
      const contactText = contactLines
        .flatMap(l => l.split(/\s{2,}|[|·•]/).map(s => s.trim()).filter(Boolean))
        .join('   ')
      doc.text(contactText, { lineGap: 1 })
    }

    // ── Render sections ────────────────────────────────────────────────────────
    for (const section of sections) {
      inSection = true
      // Section heading
      doc.moveDown(0.6)
      doc.font('Helvetica-Bold').fontSize(10).fillColor('#1a1a1a')
        .text(section.heading.replace(/\*\*/g, ''))
      const y = doc.y + 2
      doc.moveTo(52, y).lineTo(52 + W, y).lineWidth(0.75).strokeColor('#d0d0d0').stroke()
      doc.moveDown(0.35)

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
          doc.font('Helvetica').fontSize(10).fillColor('#1a1a1a')
          doc.text('•  ' + text, { indent: 0, lineGap: 1, width: W })
          i++; continue
        }

        // Skills row
        if (isSkills) {
          const skills = c.split(/[,|·•]+/).map(s => s.trim()).filter(Boolean)
          if (skills.length > 1) {
            doc.font('Helvetica').fontSize(9).fillColor('#333').text(skills.join('  ·  '), { lineGap: 2 })
            i++; continue
          }
        }

        // Summary paragraph
        if (isSummary) {
          doc.font('Helvetica').fontSize(10).fillColor('#1a1a1a').text(c, { lineGap: 2, width: W })
          i++; continue
        }

        // Bold-only or section-like line = entry title or company
        const isBoldLine = /^\*\*.*\*\*$/.test(rawLine.trim()) || /^\*\*/.test(rawLine.trim())
        const DATE_RANGE_RE = /(.+?)\s{2,}(.+?\d{4}.*)$|(.+?)\s*\|\s*(.+)$/
        const dateMatch = DATE_RANGE_RE.exec(c)

        if (dateMatch) {
          const title = (dateMatch[1] || dateMatch[3] || '').trim()
          const date = (dateMatch[2] || dateMatch[4] || '').trim()
          doc.font('Helvetica-Bold').fontSize(10).fillColor('#1a1a1a')
          if (date) {
            const dateW = doc.widthOfString(date)
            doc.text(title, 52, doc.y, { continued: false, width: W - dateW - 10 })
            doc.font('Helvetica').fontSize(9).fillColor('#666')
            doc.text(date, 52 + W - dateW, doc.y - doc.currentLineHeight(), { lineBreak: false })
          } else {
            doc.text(title, { width: W })
          }
          // Look ahead for subtitle
          if (i + 1 < section.lines.length) {
            const next = clean(section.lines[i + 1])
            if (next && !/^[-•*▪‣]/.test(next) && !SECTION_RE.test(next) && !DATE_RANGE_RE.test(next)) {
              i++
              doc.font('Helvetica').fontSize(9.5).fillColor('#444').text(clean(section.lines[i]), { width: W, lineGap: 1 })
            }
          }
          i++; continue
        }

        if (isBoldLine) {
          doc.font('Helvetica-Bold').fontSize(10).fillColor('#1a1a1a').text(c, { width: W })
          i++; continue
        }

        // Fallback body text
        doc.font('Helvetica').fontSize(10).fillColor('#1a1a1a').text(c, { width: W, lineGap: 1 })
        i++
      }
    }

    void inSection

    doc.end()
  })
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { content } = body as { content: string }

    if (!content || typeof content !== 'string') {
      return NextResponse.json({ error: 'No content provided' }, { status: 400 })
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
