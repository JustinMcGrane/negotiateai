// Decides when a chat message is a complete resume, so the chat shows "Download PDF" and saves it to the
// Resume Vault. It recognizes headings exactly as the PDF export does, so the two can never disagree.
import { clean, isSectionHeading } from '@/lib/resume-pdf-parse'

export function looksLikeResume(text: string): boolean {
  if (text.length <= 400) return false
  const headings = text.split('\n').map(l => clean(l)).filter(l => l && isSectionHeading(l))
  return headings.length >= 2
}
