// Renders a parsed resume to PDF in Hayven's resume layout (measured from the approved reference resume):
// Lato; centered navy name, teal headline, contact line; summary paragraph; teal section headings with a rule;
// "Company | Title" entry lines with right-aligned dates; teal dot bullets with hanging indent.
// One page when the content fits with light tightening; otherwise it flows onto further pages without
// shrinking the text, keeping each heading and entry line with the content under it.
import PDFDocument from 'pdfkit'
import { Writable } from 'stream'
import fs from 'fs'
import path from 'path'
import { clean, parseEntryHeader, parseResume, type ParsedResume } from '@/lib/resume-pdf-parse'

export type FallbackHeader = { name?: string | null; email?: string | null }

const PAGE = { width: 612, height: 792 }
const MARGIN = { left: 40, right: 40, top: 33, bottom: 40 }
const W = PAGE.width - MARGIN.left - MARGIN.right
const BOTTOM = PAGE.height - MARGIN.bottom

const COLOR = { navy: '#142e46', teal: '#006d70', text: '#243545', rule: '#abc7cb' }
const SIZE = { name: 26, role: 13, contact: 10.7, body: 10.7, heading: 10.5, entry: 11.25, date: 10 }
const LINE_GAP = 2.3

// Ligatures ("fi", "ti", "fl") are drawn as single glyphs; some ATS text extractors then drop those letters.
const NO_LIGATURES = { liga: false, clig: false, dlig: false }

const SKILLS_RE = /SKILL|TOOLS|COMPETENC|TECHNOLOG/

type Fonts = { R: string; B: string }

function loadFonts(doc: PDFKit.PDFDocument): Fonts {
  try {
    const dir = path.join(process.cwd(), 'public', 'fonts')
    doc.registerFont('LatoR', fs.readFileSync(path.join(dir, 'Lato-Regular.woff')))
    doc.registerFont('LatoB', fs.readFileSync(path.join(dir, 'Lato-Bold.woff')))
    return { R: 'LatoR', B: 'LatoB' }
  } catch {
    return { R: 'Helvetica', B: 'Helvetica-Bold' }
  }
}

// Exported for tests: render at a fixed scale.
export function renderOnce(parsed: ParsedResume, sc: number): Promise<{ buffer: Buffer; pages: number }> {
  return new Promise((resolve, reject) => {
    let pages = 1
    const doc = new PDFDocument({ size: 'LETTER', margins: { top: MARGIN.top, bottom: MARGIN.bottom, left: MARGIN.left, right: MARGIN.right } })
    const f = loadFonts(doc)
    const chunks: Buffer[] = []
    const sink = new Writable({ write(chunk: Buffer, _e: BufferEncoding, cb: () => void) { chunks.push(chunk); cb() } })
    doc.pipe(sink)
    doc.on('pageAdded', () => { pages++ })
    sink.on('finish', () => resolve({ buffer: Buffer.concat(chunks), pages }))
    sink.on('error', reject)
    doc.on('error', reject)

    const s = (n: number) => n * sc
    const text = (str: string, opts: PDFKit.Mixins.TextOptions = {}) => doc.text(str, { features: NO_LIGATURES, lineGap: s(LINE_GAP), ...opts } as PDFKit.Mixins.TextOptions)
    const textAt = (str: string, x: number, y: number, opts: PDFKit.Mixins.TextOptions = {}) => doc.text(str, x, y, { features: NO_LIGATURES, lineGap: s(LINE_GAP), ...opts } as PDFKit.Mixins.TextOptions)
    const bodyLine = s(SIZE.body * 1.2 + LINE_GAP)
    // Start a new page instead of leaving a heading or entry line stranded at the bottom.
    const keepRoom = (needed: number) => { if (doc.y + needed > BOTTOM) { doc.addPage(); doc.y = MARGIN.top } }

    // ── Header ──
    const { header, summary, sections } = parsed
    if (header.name) {
      doc.font(f.B).fontSize(s(SIZE.name)).fillColor(COLOR.navy)
      text(header.name, { width: W, align: 'center', lineGap: 0 })
      doc.y -= s(1)
    }
    if (header.role) {
      doc.font(f.B).fontSize(s(SIZE.role)).fillColor(COLOR.teal)
      text(header.role, { width: W, align: 'center', lineGap: 0 })
      doc.y += s(4)
    }
    if (header.contacts.length) {
      doc.font(f.R).fontSize(s(SIZE.contact)).fillColor(COLOR.text)
      text(header.contacts.join('   |   '), { width: W, align: 'center' })
    }

    // ── Summary (no heading, as in the reference) ──
    const summaryText = summary.map(l => clean(l).replace(/^[-•*▪‣]\s*/, '')).filter(Boolean).join(' ')
    if (summaryText) {
      doc.y += s(7.8)
      doc.font(f.R).fontSize(s(SIZE.body)).fillColor(COLOR.text)
      text(summaryText, { width: W })
    }

    // ── Sections ──
    for (const section of sections) {
      doc.y += s(11)
      keepRoom(s(SIZE.heading * 1.2) + bodyLine * 2)
      const headingY = doc.y
      doc.font(f.B).fontSize(s(SIZE.heading)).fillColor(COLOR.teal)
      textAt(section.heading, MARGIN.left, headingY, { lineBreak: false, lineGap: 0 })
      const ruleX = MARGIN.left + doc.widthOfString(section.heading) + s(12)
      const ruleY = headingY + s(SIZE.heading) * 0.55
      doc.moveTo(ruleX, ruleY).lineTo(MARGIN.left + W, ruleY).lineWidth(0.6).strokeColor(COLOR.rule).stroke()
      doc.x = MARGIN.left
      doc.y = headingY + s(SIZE.heading * 1.2) + s(6)

      const isSkills = SKILLS_RE.test(section.heading)
      let first = true
      let afterEntry = false
      // Height of an entry (its line plus the bullets under it), to keep a whole role on one page.
      const entryBlockHeight = (from: number) => {
        let h = s(SIZE.entry * 1.2) + s(3.1)
        doc.font(f.R).fontSize(s(SIZE.body))
        for (let k = from + 1; k < section.lines.length; k++) {
          const b = clean(section.lines[k])
          if (!b) continue
          if (!/^[-•*▪‣]/.test(b)) break
          const lines = Math.max(1, Math.ceil(doc.widthOfString(b.replace(/^[-•*▪‣]\s*/, ''), { features: NO_LIGATURES } as unknown as PDFKit.Mixins.TextOptions) / (W - 13)))
          h += lines * bodyLine + s(3)
        }
        return h
      }

      for (let idx = 0; idx < section.lines.length; idx++) {
        const raw = section.lines[idx]
        const c = clean(raw)
        if (!c) continue

        // Bullet: teal dot, hanging indent.
        if (/^[-•*▪‣]/.test(c)) {
          const body = c.replace(/^[-•*▪‣]\s*/, '')
          keepRoom(bodyLine)
          const y = doc.y + (first || afterEntry ? 0 : s(3))
          doc.font(f.R).fontSize(s(SIZE.body))
          doc.fillColor(COLOR.teal)
          textAt('•', MARGIN.left + 2, y, { width: 10, lineGap: 0 })
          doc.fillColor(COLOR.text)
          textAt(body, MARGIN.left + 13, y, { width: W - 13 })
          doc.x = MARGIN.left
          first = false
          afterEntry = false
          continue
        }

        // Skills: "Category: a, b" gets a bold label; plain lists stay plain.
        if (isSkills) {
          const m = /^([^:]{2,40}):\s*(.+)$/.exec(c)
          if (!first) doc.y += s(3)
          doc.fontSize(s(SIZE.body))
          if (m) {
            doc.font(f.B).fillColor(COLOR.navy)
            text(m[1] + ': ', { continued: true, width: W })
            doc.font(f.R).fillColor(COLOR.text)
            text(m[2].split(/\s*[·•|]\s*/).join(', '), { width: W })
          } else {
            doc.font(f.R).fillColor(COLOR.text)
            text(c, { width: W })
          }
          first = false
          afterEntry = false
          continue
        }

        // Entry line: "Company | Title" bold on the left, dates right-aligned on the same line.
        const entry = parseEntryHeader(c)
        if (entry) {
          if (!first) doc.y += s(12.3)
          // Keep the whole role together when it fits on one page; a very long role may still split.
          const block = entryBlockHeight(idx)
          keepRoom(block <= (BOTTOM - MARGIN.top) / 2 ? block : s(SIZE.entry * 1.2) + bodyLine)
          const y = doc.y
          let dateW = 0
          if (entry.date) {
            doc.font(f.R).fontSize(s(SIZE.date)).fillColor(COLOR.text)
            dateW = doc.widthOfString(entry.date)
            textAt(entry.date, MARGIN.left, y + s(1), { width: W, align: 'right', lineBreak: false, lineGap: 0 })
          }
          doc.font(f.B).fontSize(s(SIZE.entry)).fillColor(COLOR.navy)
          textAt(entry.left, MARGIN.left, y, { width: W - (dateW ? dateW + 14 : 0), lineGap: 0 })
          doc.x = MARGIN.left
          doc.y += s(3.1)
          first = false
          afterEntry = true
          continue
        }

        // Anything else: plain body text ("MEDDICC Sales Training • Sandler Sales Training").
        doc.font(f.R).fontSize(s(SIZE.body)).fillColor(COLOR.text)
        text(c, { width: W })
        first = false
        afterEntry = false
      }
    }

    doc.end()
  })
}

// One page when it fits with light tightening; otherwise a clean multi-page layout at full size.
export async function renderResumePdf(content: string, fallback: FallbackHeader = {}): Promise<{ buffer: Buffer; pages: number }> {
  const parsed = parseResume(content)
  // The AI sometimes leaves out the name and contact block. The account's own name and email are a safe header.
  if (!parsed.header.name && parsed.header.contacts.length === 0) {
    const name = fallback.name?.trim()
    if (name) parsed.header.name = name
    if (fallback.email) parsed.header.contacts.push(fallback.email)
  }
  for (const sc of [1, 0.97, 0.94]) {
    const r = await renderOnce(parsed, sc)
    if (r.pages <= 1) return r
  }
  return renderOnce(parsed, 1)
}
