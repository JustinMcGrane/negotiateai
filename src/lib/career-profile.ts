// Structured career profile: what the user does now vs. what they want next.
// Pure (no imports) so it is shared by the API, the dashboard, Sarah's prompts and the tests.
// Key rule: the CURRENT role is never treated as the goal. Career changers are a first-class case.

export type PrimaryGoal =
  | 'new_job' | 'career_change' | 'negotiate_offer' | 'raise' | 'promotion' | 'resume' | 'interview_prep' | 'evaluate_comp'

export const PRIMARY_GOALS: readonly PrimaryGoal[] = ['new_job', 'career_change', 'negotiate_offer', 'raise', 'promotion', 'resume', 'interview_prep', 'evaluate_comp']

export const GOAL_LABELS: Record<PrimaryGoal, string> = {
  new_job: 'Land a new job',
  career_change: 'Change careers',
  negotiate_offer: 'Negotiate a job offer',
  raise: 'Get a raise',
  promotion: 'Get promoted',
  resume: 'Improve my resume',
  interview_prep: 'Prepare for interviews',
  evaluate_comp: 'Check if I am paid fairly',
}

export type JobSearchStage = 'not_started' | 'exploring' | 'applying' | 'interviewing' | 'offer'
export type EmploymentStatus = 'employed' | 'unemployed' | 'student' | 'freelance' | 'other'

const STAGES: readonly JobSearchStage[] = ['not_started', 'exploring', 'applying', 'interviewing', 'offer']
const STATUSES: readonly EmploymentStatus[] = ['employed', 'unemployed', 'student', 'freelance', 'other']
const EXPERIENCE = ['0-2', '3-5', '6-10', '10+'] as const

export interface CareerProfile {
  name?: string
  currentJobTitle?: string
  targetJobTitle?: string
  currentIndustry?: string
  targetIndustry?: string
  yearsExperience?: string
  currentSalaryUsd?: number
  targetSalaryUsd?: number
  location?: string
  employmentStatus?: EmploymentStatus
  primaryGoal?: PrimaryGoal
  secondaryGoals?: PrimaryGoal[]
  careerTransition?: boolean | null
  jobSearchStage?: JobSearchStage
  hasResume?: boolean
  hasJobDescription?: boolean
  currentPriority?: string
  acquisitionSource?: string
  acquisitionIntent?: string
  intendedTool?: string
}

// ---------- database mapping ----------

type Row = Record<string, unknown>
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)

export function rowToCareerProfile(row: Row | null | undefined, extras: { hasResume?: boolean } = {}): CareerProfile {
  if (!row) return {}
  const legacyGoal = str(row.onboarding_goal)
  const legacyToNew: Record<string, PrimaryGoal> = { new_job: 'new_job', negotiate: 'negotiate_offer', raise: 'raise', resume: 'resume' }
  const goal = (str(row.primary_goal) as PrimaryGoal | undefined) ?? (legacyGoal ? legacyToNew[legacyGoal] : undefined)
  return {
    name: str(row.name)?.split(' ')[0],
    // Older accounts only have onboarding_role, which was captured as the person's current role/field.
    currentJobTitle: str(row.current_job_title) ?? str(row.onboarding_role),
    targetJobTitle: str(row.target_job_title),
    currentIndustry: str(row.current_industry),
    targetIndustry: str(row.target_industry),
    yearsExperience: str(row.onboarding_experience),
    currentSalaryUsd: num(row.current_salary_usd),
    targetSalaryUsd: num(row.target_salary_usd),
    location: str(row.location),
    employmentStatus: STATUSES.includes(row.employment_status as EmploymentStatus) ? (row.employment_status as EmploymentStatus) : undefined,
    primaryGoal: goal && PRIMARY_GOALS.includes(goal) ? goal : undefined,
    secondaryGoals: Array.isArray(row.secondary_goals) ? (row.secondary_goals as string[]).filter((g): g is PrimaryGoal => PRIMARY_GOALS.includes(g as PrimaryGoal)) : [],
    careerTransition: typeof row.career_transition === 'boolean' ? row.career_transition : null,
    jobSearchStage: STAGES.includes(row.job_search_stage as JobSearchStage) ? (row.job_search_stage as JobSearchStage) : undefined,
    hasResume: extras.hasResume,
    hasJobDescription: row.has_job_description === true,
    currentPriority: str(row.current_priority),
    acquisitionSource: str(row.acquisition_source),
    acquisitionIntent: str(row.acquisition_intent),
    intendedTool: str(row.intended_tool),
  }
}

const GOAL_TO_LEGACY: Record<PrimaryGoal, string> = {
  new_job: 'new_job', career_change: 'new_job', interview_prep: 'new_job',
  resume: 'resume', negotiate_offer: 'negotiate', evaluate_comp: 'negotiate',
  raise: 'raise', promotion: 'raise',
}

// Maps a (partial) profile to DB columns. Also keeps the legacy onboarding_* columns in step so older code keeps working.
export function careerProfileToRow(p: Partial<CareerProfile>): Row {
  const row: Row = {}
  if ('currentJobTitle' in p) { row.current_job_title = p.currentJobTitle ?? null; row.onboarding_role = p.currentJobTitle ?? null }
  if ('targetJobTitle' in p) row.target_job_title = p.targetJobTitle ?? null
  if ('currentIndustry' in p) row.current_industry = p.currentIndustry ?? null
  if ('targetIndustry' in p) row.target_industry = p.targetIndustry ?? null
  if ('yearsExperience' in p) row.onboarding_experience = p.yearsExperience ?? null
  if ('currentSalaryUsd' in p) row.current_salary_usd = p.currentSalaryUsd ?? null
  if ('targetSalaryUsd' in p) row.target_salary_usd = p.targetSalaryUsd ?? null
  if ('location' in p) row.location = p.location ?? null
  if ('employmentStatus' in p) row.employment_status = p.employmentStatus ?? null
  if ('primaryGoal' in p) {
    row.primary_goal = p.primaryGoal ?? null
    row.onboarding_goal = p.primaryGoal ? GOAL_TO_LEGACY[p.primaryGoal] : null
  }
  if ('secondaryGoals' in p) row.secondary_goals = p.secondaryGoals ?? []
  if ('careerTransition' in p) row.career_transition = p.careerTransition ?? null
  if ('jobSearchStage' in p) {
    row.job_search_stage = p.jobSearchStage ?? null
    const legacy = p.jobSearchStage === 'applying' || p.jobSearchStage === 'interviewing' ? 'actively_looking'
      : p.jobSearchStage === 'exploring' ? 'casually_looking'
      : p.jobSearchStage === 'offer' ? 'have_offer' : null
    if (legacy) row.onboarding_situation = legacy
  }
  if ('hasJobDescription' in p) row.has_job_description = p.hasJobDescription === true
  if ('currentPriority' in p) row.current_priority = p.currentPriority ?? null
  if ('acquisitionSource' in p) row.acquisition_source = p.acquisitionSource ?? null
  if ('acquisitionIntent' in p) row.acquisition_intent = p.acquisitionIntent ?? null
  if ('intendedTool' in p) row.intended_tool = p.intendedTool ?? null
  row.career_profile_updated_at = new Date().toISOString()
  return row
}

// ---------- validation (used by the API; never trust client input) ----------

const clean = (v: unknown, max = 100): string | null | undefined => {
  if (v === null) return null
  if (typeof v !== 'string') return undefined
  const t = v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max)
  return t || null
}

export function sanitizeCareerProfileInput(input: unknown): Partial<CareerProfile> {
  if (!input || typeof input !== 'object') return {}
  const i = input as Record<string, unknown>
  const out: Partial<CareerProfile> = {}
  const text: Array<[keyof CareerProfile, number]> = [
    ['currentJobTitle', 100], ['targetJobTitle', 100], ['currentIndustry', 80], ['targetIndustry', 80],
    ['location', 100], ['currentPriority', 140], ['acquisitionSource', 40], ['acquisitionIntent', 30], ['intendedTool', 60],
  ]
  for (const [key, max] of text) {
    if (key in i) {
      const v = clean(i[key], max)
      if (v !== undefined) (out as Record<string, unknown>)[key] = v ?? undefined
    }
  }
  if ('yearsExperience' in i) out.yearsExperience = (EXPERIENCE as readonly string[]).includes(i.yearsExperience as string) ? (i.yearsExperience as string) : undefined
  for (const key of ['currentSalaryUsd', 'targetSalaryUsd'] as const) {
    if (key in i) {
      const value = i[key]
      // Only explicit null clears a salary. An invalid field must never reach the row mapper.
      if (value === null) {
        out[key] = undefined
        continue
      }
      const amount = typeof value === 'string' ? value.trim() : value
      const n = typeof amount === 'string' && /^\$?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(amount)
        ? Number(amount.replace(/[$,]/g, ''))
        : amount
      if (typeof n === 'number' && n >= 10000 && n <= 5000000) out[key] = Math.round(n)
    }
  }
  if ('employmentStatus' in i) out.employmentStatus = STATUSES.includes(i.employmentStatus as EmploymentStatus) ? (i.employmentStatus as EmploymentStatus) : undefined
  if ('jobSearchStage' in i) out.jobSearchStage = STAGES.includes(i.jobSearchStage as JobSearchStage) ? (i.jobSearchStage as JobSearchStage) : undefined
  if ('primaryGoal' in i) out.primaryGoal = PRIMARY_GOALS.includes(i.primaryGoal as PrimaryGoal) ? (i.primaryGoal as PrimaryGoal) : undefined
  if ('secondaryGoals' in i) out.secondaryGoals = Array.isArray(i.secondaryGoals) ? (i.secondaryGoals as unknown[]).filter((g): g is PrimaryGoal => PRIMARY_GOALS.includes(g as PrimaryGoal)).slice(0, 4) : []
  if ('careerTransition' in i) out.careerTransition = typeof i.careerTransition === 'boolean' ? i.careerTransition : null
  if ('hasJobDescription' in i) out.hasJobDescription = i.hasJobDescription === true
  return out
}

// ---------- reasoning about the profile ----------

const norm = (s?: string) => (s ?? '').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim()

export function isCareerChanger(p: CareerProfile): boolean {
  if (p.careerTransition === true) return true
  if (p.careerTransition === false) return false
  if (p.primaryGoal === 'career_change') return true
  const cur = norm(p.currentJobTitle), tgt = norm(p.targetJobTitle)
  return Boolean(cur && tgt && cur !== tgt && !cur.includes(tgt) && !tgt.includes(cur) && p.primaryGoal !== 'promotion' && p.primaryGoal !== 'raise')
}

export type DashboardMode = 'career_changer' | 'job_seeker' | 'offer' | 'raise' | 'promotion' | 'interview' | 'comp' | 'resume' | 'general'

export function dashboardMode(p: CareerProfile): DashboardMode {
  if (p.primaryGoal === 'negotiate_offer' || p.jobSearchStage === 'offer') return 'offer'
  if (isCareerChanger(p)) return 'career_changer'
  switch (p.primaryGoal) {
    case 'raise': return 'raise'
    case 'promotion': return 'promotion'
    case 'interview_prep': return 'interview'
    case 'evaluate_comp': return 'comp'
    case 'resume': return 'resume'
    case 'new_job': return 'job_seeker'
    default: return p.jobSearchStage === 'applying' || p.jobSearchStage === 'interviewing' ? 'job_seeker' : 'general'
  }
}

// The smallest set of facts needed to personalize. Salary is only asked for when the goal is about pay.
export function missingForOnboarding(p: CareerProfile): string[] {
  const missing: string[] = []
  if (!p.primaryGoal) missing.push('primaryGoal')
  if (!p.currentJobTitle) missing.push('currentJobTitle')
  if (isCareerChanger(p) && !p.targetJobTitle) missing.push('targetJobTitle')
  return missing
}

export function salaryRelevant(p: CareerProfile): boolean {
  return ['negotiate_offer', 'raise', 'promotion', 'evaluate_comp'].includes(p.primaryGoal ?? '') || p.acquisitionIntent === 'salary'
}

// ---------- text for AI prompts ----------

const money = (n?: number) => (n ? `$${n.toLocaleString('en-US')}` : undefined)

// Always labels current vs. target explicitly and says what NOT to do for career changers.
export function formatCareerContext(p: CareerProfile): string {
  const lines: string[] = []
  if (p.name) lines.push(`Name: ${p.name}`)
  if (p.currentJobTitle) lines.push(`Current role: ${p.currentJobTitle}${p.currentIndustry ? ` (${p.currentIndustry})` : ''}`)
  if (p.targetJobTitle) lines.push(`TARGET role (what they want next): ${p.targetJobTitle}${p.targetIndustry ? ` (${p.targetIndustry})` : ''}`)
  if (p.yearsExperience) lines.push(`Years of experience: ${p.yearsExperience}`)
  if (p.location) lines.push(`Location: ${p.location}`)
  if (p.primaryGoal) lines.push(`Primary goal: ${GOAL_LABELS[p.primaryGoal]}`)
  if (p.secondaryGoals?.length) lines.push(`Other goals: ${p.secondaryGoals.map(g => GOAL_LABELS[g]).join(', ')}`)
  if (p.jobSearchStage) lines.push(`Job search stage: ${p.jobSearchStage.replace('_', ' ')}`)
  if (p.employmentStatus) lines.push(`Employment: ${p.employmentStatus}`)
  if (salaryRelevant(p)) {
    if (p.currentSalaryUsd) lines.push(`Current salary: ${money(p.currentSalaryUsd)}`)
    if (p.targetSalaryUsd) lines.push(`Target salary: ${money(p.targetSalaryUsd)}`)
  }
  if (p.currentPriority) lines.push(`Current priority: ${p.currentPriority}`)
  if (p.hasResume !== undefined) lines.push(`Resume on file: ${p.hasResume ? 'yes' : 'no'}`)
  if (!lines.length) return ''
  let text = `ABOUT THIS USER (confirmed by the user; if anything they say in this conversation differs, the newer statement wins):\n${lines.join('\n')}`
  if (isCareerChanger(p) && p.currentJobTitle && p.targetJobTitle) {
    text += `\n\nThis person is CHANGING CAREERS from ${p.currentJobTitle} to ${p.targetJobTitle}. Their current role is where they are coming FROM, not the goal. Do not suggest promotion, performance reviews, or growth paths within ${p.currentJobTitle}. Help them reach ${p.targetJobTitle} roles by positioning their transferable experience.`
  }
  return text
}

// ---------- greeting and next actions (only from what we actually know) ----------

export interface SarahAction { label: string; prompt: string }

function years(p: CareerProfile): string {
  return p.yearsExperience ? ` after ${p.yearsExperience === '10+' ? '10+' : p.yearsExperience} years` : ''
}

export function buildSarahGreeting(p: CareerProfile): { message: string; actions: SarahAction[]; known: boolean } {
  const hey = p.name ? `Hey ${p.name}!` : 'Hey!'
  const cur = p.currentJobTitle
  const tgt = p.targetJobTitle
  const mode = dashboardMode(p)

  if (mode === 'career_changer' && tgt) {
    return {
      known: true,
      message: `${hey} You're working toward a ${tgt} role${cur ? `, coming from ${cur}${years(p)}` : ''}. Let's start by positioning your ${cur ? 'experience' : 'background'} for ${tgt} hiring managers. Where would you like to begin?`,
      actions: [
        { label: 'Review my resume', prompt: `I'd like you to review my resume for ${tgt} roles.` },
        { label: 'Identify my transferable skills', prompt: `What transferable skills from ${cur ?? 'my current work'} are most relevant to ${tgt} roles?` },
        { label: 'Find gaps in my experience', prompt: `What gaps in my experience should I address for ${tgt} roles?` },
        { label: `Practice a ${tgt} interview`, prompt: `Run a practice interview for a ${tgt} role with me.` },
      ],
    }
  }
  if (mode === 'offer') {
    return {
      known: true,
      message: `${hey} You have an offer to work through${tgt ? ` for a ${tgt} role` : ''}. Let's figure out how to evaluate it and what to ask for.`,
      actions: [
        { label: 'Evaluate my offer', prompt: 'Help me evaluate my offer.' },
        { label: 'Plan my counter', prompt: 'Help me plan a counter-offer.' },
        { label: 'Practice the conversation', prompt: 'Roleplay the negotiation conversation with me.' },
      ],
    }
  }
  if (mode === 'raise' || mode === 'promotion') {
    return {
      known: true,
      message: `${hey} You're working toward ${mode === 'raise' ? 'a raise' : 'a promotion'}${cur ? ` as a ${cur}` : ''}. Let's build the case so it's specific to you.`,
      actions: [
        { label: 'Build my case', prompt: `Help me build the case for ${mode === 'raise' ? 'a raise' : 'a promotion'}.` },
        { label: 'Practice the conversation', prompt: 'Roleplay the conversation with my manager.' },
        { label: 'What is my market value?', prompt: 'What should someone in my role be paid?' },
      ],
    }
  }
  if (mode === 'resume' || mode === 'job_seeker' || mode === 'interview') {
    const aim = tgt ?? cur
    return {
      known: true,
      message: `${hey} ${aim ? `You're aiming for ${tgt ? `a ${tgt} role` : `your next ${cur} role`}.` : "I've got your goals noted."} ${mode === 'interview' ? "Let's get you ready for the interview." : "Let's start with the most useful next step."}`,
      actions: [
        { label: 'Review my resume', prompt: 'I would like you to review my resume.' },
        { label: 'Practice an interview', prompt: `Run a practice interview${aim ? ` for ${aim}` : ''} with me.` },
        { label: 'Plan my job search', prompt: 'Help me plan my job search.' },
      ],
    }
  }
  if (cur) {
    return {
      known: true,
      message: `${hey} I have you down as a ${cur}. What would you like to work on?`,
      actions: [
        { label: 'Review my resume', prompt: 'I would like you to review my resume.' },
        { label: 'Check my market value', prompt: 'What should someone in my role be paid?' },
        { label: 'Plan my next move', prompt: 'Help me plan my next career move.' },
      ],
    }
  }
  return { known: false, message: `${hey} I'm Sarah, your career coach. What are you working on right now?`, actions: [] }
}

// Recommended next step for the dashboard.
export function nextStep(p: CareerProfile): { title: string; cta: string; href: string; reason: string } {
  const tgt = p.targetJobTitle
  switch (dashboardMode(p)) {
    case 'career_changer':
      return { title: tgt ? `Optimize your resume for ${tgt} positions` : 'Position your resume for your next role', cta: 'Analyze my resume', href: '/resume', reason: 'Your resume is the first thing a hiring manager sees.' }
    case 'resume':
      return { title: 'Get feedback on your resume', cta: 'Analyze my resume', href: '/resume', reason: 'Your first analysis is free.' }
    case 'job_seeker':
      return { title: 'Make sure your resume is ready to apply with', cta: 'Analyze my resume', href: '/resume', reason: 'Then track every application in one place.' }
    case 'offer':
      return { title: 'Work out what to ask for', cta: 'Talk to Sarah', href: '/recruiter', reason: 'Plan your counter before you reply.' }
    case 'raise':
    case 'promotion':
      return { title: 'Build your case with Sarah', cta: 'Talk to Sarah', href: '/recruiter', reason: 'Specific accomplishments make the strongest case.' }
    case 'interview':
      return { title: 'Practice a real interview question', cta: 'Start practicing', href: '/tools/interview-coach', reason: 'One practice question with feedback is free.' }
    case 'comp':
      return { title: 'See where your pay stands', cta: 'Check my market range', href: '/tools/comp-analyzer', reason: 'Free percentile ranges for your role.' }
    default:
      return { title: 'Tell Sarah what you are working on', cta: 'Talk to Sarah', href: '/recruiter', reason: 'She will point you to the right tool.' }
  }
}
