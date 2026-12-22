import { PERSONAS } from './personas'

export const INTERVIEW_STAGES = [
  'Initial recruiter screen',
  'Hiring manager interview',
  'Final round',
  'Post-offer negotiation',
] as const

export type InterviewStage = (typeof INTERVIEW_STAGES)[number]

const SIMULATOR_MAX_TURNS = 6

function clip(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim().replace(/\s+/g, ' ')
  if (!text || text.length > max) return null
  return text
}

function clipMoney(value: unknown): string | null {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0 && value < 10_000_000) {
    return String(Math.round(value))
  }
  if (typeof value !== 'string') return null
  const text = value.trim().replace(/[$,]/g, '')
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(text)) return null
  return text
}

export function buildInterviewSystemPrompt(input: {
  role: unknown
  target: unknown
  stage: unknown
  maxTurns: unknown
  finalTurn: unknown
}): string | null {
  const role = clip(input.role, 80)
  const target = clip(input.target, 40)
  const stage = typeof input.stage === 'string' && (INTERVIEW_STAGES as readonly string[]).includes(input.stage)
    ? input.stage
    : null
  const maxTurns = input.maxTurns === 1 || input.maxTurns === 5 ? input.maxTurns : null
  if (!role || !target || !stage || !maxTurns) return null

  const coaching = input.finalTurn === true
    ? '\n\nThis is the final turn. Now give COACHING FEEDBACK: with 3 numbered tips.'
    : ''

  return `You are a recruiter conducting a real interview for a ${role} role. The candidate's target salary range is ${target}. Interview stage: ${stage}.

For the first ${maxTurns - 1} turns, ask realistic salary-related interview questions that recruiters actually ask. Be conversational. After the candidate's ${maxTurns}th response, switch to coach mode: give 3 specific, actionable tips numbered 1-3 for how they handled salary questions in this conversation. Label this section clearly with "COACHING FEEDBACK:" on its own line.

Keep responses to 2-3 sentences. No stage directions. No quotes around your speech.${coaching}`
}

export function buildSimulatorSystemPrompt(input: {
  personaId: unknown
  role: unknown
  offer: unknown
  target: unknown
  leverage: unknown
  turn: unknown
  opening: unknown
}): string | null {
  const persona = typeof input.personaId === 'string' ? PERSONAS.find((p) => p.id === input.personaId) : undefined
  const role = clip(input.role, 80)
  const offer = clipMoney(input.offer)
  const target = clipMoney(input.target)
  const leverage = input.leverage == null || input.leverage === '' ? '' : clip(input.leverage, 200)
  if (!persona || !role || !offer || !target || leverage === null) return null

  if (input.opening === true) {
    return `${persona.systemPrompt}

The candidate is applying for: ${role}
The initial offer is: $${offer}
The candidate's target is: $${target}
${leverage ? `Candidate's leverage: ${leverage}` : ''}

Open the negotiation by extending the offer warmly and stating the base salary. Keep it to 2-3 sentences.`
  }

  const turn = typeof input.turn === 'number' && Number.isInteger(input.turn) ? input.turn : Number(input.turn)
  if (!Number.isInteger(turn) || turn < 1 || turn > SIMULATOR_MAX_TURNS) return null

  return `${persona.systemPrompt}

Role: ${role}. Initial offer: $${offer}. Candidate target: $${target}.
This is turn ${turn} of ${SIMULATOR_MAX_TURNS}. ${turn === SIMULATOR_MAX_TURNS - 1 ? 'This is nearly the end — make a final decision or clear counteroffer.' : ''}`
}
