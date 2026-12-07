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
    return `- ${toolLabel(r.tool)} (${date}): ${r.summary}`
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
