// Signup copy per acquisition intent. Every statement here is true of the product (see src/lib/entitlements/policy.ts).
// No testimonials, logos, statistics, or urgency.
import type { Intent } from './acquisition'

export interface SignupCopy {
  headline: string
  subhead: string
  included: string[]
}

const COMMON = [
  'Free coaching messages with Sarah, your career coach',
  'Your first resume analysis, with an estimated ATS score and rewritten example bullets',
  'A cover letter preview and one interview practice question with feedback',
  'Track up to 3 job applications',
  'Salary and paycheck calculators',
]

export function getSignupCopy(intent: Intent | null | undefined): SignupCopy {
  switch (intent) {
    case 'resume':
      return {
        headline: 'Create your free account to analyze your resume',
        subhead: 'Your first resume analysis is free: an estimated ATS score, strengths, missing keywords and three rewritten example bullets.',
        included: COMMON,
      }
    case 'job_tracker':
      return {
        headline: 'Create your free account to track your job search',
        subhead: 'Keep up to 3 applications organized for free, and get help with your resume and interviews along the way.',
        included: [COMMON[3], COMMON[1], COMMON[0], COMMON[2], COMMON[4]],
      }
    case 'salary':
      return {
        headline: 'Create your free account to see your next steps',
        subhead: 'Compare your pay to an estimated market range, then talk it through with Sarah.',
        included: [COMMON[0], COMMON[4], COMMON[1], COMMON[2], COMMON[3]],
      }
    case 'cover_letter':
      return {
        headline: 'Create your free account to write your cover letter',
        subhead: 'Your first cover letter preview is free: a personalized opening and recommended positioning.',
        included: [COMMON[2], COMMON[1], COMMON[0], COMMON[3], COMMON[4]],
      }
    case 'interview':
      return {
        headline: 'Create your free account to practice interviewing',
        subhead: 'Get one practice question with personalized feedback for free, plus coaching from Sarah.',
        included: [COMMON[2], COMMON[0], COMMON[1], COMMON[3], COMMON[4]],
      }
    default:
      return {
        headline: 'Create your account',
        subhead: 'Free to get started. No credit card required.',
        included: COMMON,
      }
  }
}
