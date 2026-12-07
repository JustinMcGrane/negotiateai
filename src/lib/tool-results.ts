import { createServiceClient } from '@/lib/supabase/server'

export type ToolName = 'resume' | 'compensation' | 'offer' | 'negotiation' | 'cover_letter' | 'counter_offer'

export interface ToolResultSummary {
  tool: ToolName
  summary: string
  data: Record<string, unknown>
  created_at: string
}

export async function saveToolResult(userId: string, tool: ToolName, summary: string, data: Record<string, unknown>) {
  try {
    const svc = createServiceClient()
    await svc.from('tool_results').upsert(
      { user_id: userId, tool, summary, data, updated_at: new Date().toISOString() },
      { onConflict: 'user_id,tool' }
    )
  } catch {}
}

export async function getToolResults(userId: string): Promise<ToolResultSummary[]> {
  try {
    const svc = createServiceClient()
    const { data } = await svc
      .from('tool_results')
      .select('tool, summary, data, updated_at')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
    return (data ?? []).map(r => ({ ...r, created_at: r.updated_at }))
  } catch {
    return []
  }
}

export function formatToolResultsForSarah(results: ToolResultSummary[]): string {
  if (!results.length) return ''
  const lines = results.map(r => {
    const date = new Date(r.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    let detail = r.summary
    if (r.tool === 'resume' && r.data) {
      const d = r.data as Record<string, unknown>
      const parts: string[] = [`Score: ${d.overallScore}/100 (ATS: ${d.atsScore})`]
      if (d.summary) parts.push(`Summary: ${d.summary}`)
      if (Array.isArray(d.topPriorities) && d.topPriorities.length) parts.push(`Top priorities: ${(d.topPriorities as string[]).join('; ')}`)
      if (Array.isArray(d.criticalIssues) && d.criticalIssues.length) parts.push(`Critical issues: ${(d.criticalIssues as string[]).join('; ')}`)
      if (Array.isArray(d.strengths) && d.strengths.length) parts.push(`Strengths: ${(d.strengths as string[]).join('; ')}`)
      if (Array.isArray(d.sections) && d.sections.length) {
        const sectionSummary = (d.sections as Array<{name: string; score: number}>).map(s => `${s.name} (${s.score}/100)`).join(', ')
        parts.push(`Section scores: ${sectionSummary}`)
      }
      if (d.interviewReadiness) parts.push(`Interview readiness: ${d.interviewReadiness}`)
      detail = parts.join('. ')
    }
    return `- ${toolLabel(r.tool)} (${date}): ${detail}`
  })
  return `\n\nRecent tool activity:\n${lines.join('\n')}`
}

function toolLabel(tool: ToolName): string {
  const labels: Record<ToolName, string> = {
    resume: 'Resume Analysis',
    compensation: 'Compensation Analysis',
    offer: 'Offer Evaluation',
    negotiation: 'Negotiation Practice',
    cover_letter: 'Cover Letter',
    counter_offer: 'Counter Offer',
  }
  return labels[tool] ?? tool
}
