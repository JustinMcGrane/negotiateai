// Copy for every paywall. Pure (no imports of app code) so it can be tested.
// Rules: only state things that are true, never invent urgency/scarcity/testimonials/statistics.

import type { PaywallReason } from './policy'

export const PRO_PRICE_LABEL = '$20/month'

export interface PaywallContext {
  targetRole?: string | null
  currentRole?: string | null
  goal?: string | null
  used?: number | null
  remaining?: number | null
  trialDays?: number | null
  // Only pass insight text that was computed from the user's own data.
  insight?: string | null
}

export interface PaywallCopy {
  eyebrow: string
  headline: string
  subheadline: string
  benefits: string[]
  cta: string
  secondary: string
}

function secondary(trialDays?: number | null): string {
  if (trialDays && trialDays > 0) {
    return `${trialDays}-day free trial, then ${PRO_PRICE_LABEL}. Cancel anytime before the trial ends and you won't be charged.`
  }
  return `${PRO_PRICE_LABEL}, billed monthly. Cancel anytime.`
}

export function getPaywallCopy(reason: PaywallReason, ctx: PaywallContext = {}): PaywallCopy {
  const target = ctx.targetRole?.trim()
  const current = ctx.currentRole?.trim()
  const sec = secondary(ctx.trialDays)

  switch (reason) {
    case 'resume_download_locked':
      return {
        eyebrow: 'Pro feature',
        headline: 'Your optimized resume is ready.',
        subheadline: 'Download your professionally formatted resume and start applying for your next role.',
        benefits: [
          'Download your resume as a PDF',
          'Tailor your resume to unlimited job descriptions',
          'Get detailed ATS feedback',
          'Generate matching cover letters',
          'Continue working with Sarah',
        ],
        cta: `Unlock my resume — ${PRO_PRICE_LABEL}`,
        secondary: sec,
      }

    case 'resume_rewrite_locked':
      return {
        eyebrow: 'Pro feature',
        headline: 'Get the complete rewrite.',
        subheadline:
          "I've shown you the biggest improvements. Pro unlocks the full resume rewritten for your target role, with a downloadable version.",
        benefits: [
          'Your complete resume, rewritten section by section',
          'Unlimited job-specific tailoring',
          'PDF download',
          'Saved resume versions in your Resume Vault',
          'Re-analysis after every improvement',
        ],
        cta: `Unlock my full resume — ${PRO_PRICE_LABEL}`,
        secondary: sec,
      }

    case 'resume_tailoring_locked':
      return {
        eyebrow: 'Pro feature',
        headline: 'Tailor your resume to any job.',
        subheadline: 'Paste a job description and get your resume aligned to it, using only your real experience.',
        benefits: [
          'Unlimited job-specific tailoring',
          'Keyword alignment based on your actual experience',
          'Detailed ATS feedback',
          'PDF download',
        ],
        cta: `Unlock resume tailoring — ${PRO_PRICE_LABEL}`,
        secondary: sec,
      }

    case 'resume_analysis_limit_reached':
      return {
        eyebrow: 'Free resume analysis used',
        headline: 'Keep improving your resume.',
        subheadline: 'You used your free resume analysis. Pro lets you re-analyze after every change and see your progress.',
        benefits: [
          'Unlimited resume analyses',
          'Complete resume rewrites',
          'Unlimited job-specific tailoring',
          'PDF downloads and saved versions',
        ],
        cta: `Unlock unlimited analysis — ${PRO_PRICE_LABEL}`,
        secondary: sec,
      }

    case 'chat_limit_reached': {
      const progress =
        ctx.used && ctx.used > 0
          ? `You've had ${ctx.used} coaching ${ctx.used === 1 ? 'message' : 'messages'} with Sarah so far.`
          : 'Pick up where you left off.'
      return {
        eyebrow: "You've used your free messages",
        headline: 'Keep working with Sarah.',
        subheadline: `Continue your personalized coaching without starting over. ${progress}`,
        benefits: [
          'Unlimited conversations with Sarah',
          'Sarah remembers your goals between sessions',
          'Resume rewrites and PDF download',
          'Interview and negotiation practice',
        ],
        cta: `Continue with Sarah — ${PRO_PRICE_LABEL}`,
        secondary: sec,
      }
    }

    case 'cover_letter_locked':
      return {
        eyebrow: 'Pro feature',
        headline: 'Your cover letter preview is ready.',
        subheadline: 'Unlock the complete letter, tailored to the job you are applying for.',
        benefits: [
          'Complete cover letters',
          'Unlimited generation',
          'Job-specific customization',
          'Export your letter',
        ],
        cta: `Unlock my cover letter — ${PRO_PRICE_LABEL}`,
        secondary: sec,
      }

    case 'job_tracker_limit_reached':
      return {
        eyebrow: 'Free limit reached',
        headline: 'Keep your job search organized.',
        subheadline: "You've reached your free application limit. Upgrade to track every opportunity in one place.",
        benefits: [
          'Track unlimited applications',
          'Status tracking for every opportunity',
          'Everything stays in one place',
        ],
        cta: `Unlock unlimited tracking — ${PRO_PRICE_LABEL}`,
        secondary: sec,
      }

    case 'interview_practice_limit_reached':
      return {
        eyebrow: 'Free practice used',
        headline: 'Keep practicing.',
        subheadline: 'You used your free practice question and feedback. Pro unlocks full simulations with detailed feedback.',
        benefits: [
          'Unlimited practice sessions',
          'Detailed feedback and scoring',
          'Full negotiation simulations',
          'Continue coaching with Sarah',
        ],
        cta: `Unlock unlimited practice — ${PRO_PRICE_LABEL}`,
        secondary: sec,
      }

    case 'negotiation_tool_locked':
      return {
        eyebrow: 'Pro feature',
        headline: 'Prepare for your next salary conversation.',
        subheadline: ctx.insight?.trim() || 'Get a negotiation strategy built around your role, your offer and your goals.',
        benefits: [
          'Counter-offer builder and negotiation playbook',
          'Objection handling for the conversations you expect',
          'Offer evaluation',
          'Practice the conversation with Sarah',
        ],
        cta: `Unlock my negotiation strategy — ${PRO_PRICE_LABEL}`,
        secondary: sec,
      }

    case 'advanced_calculator_locked':
      return {
        eyebrow: 'Pro feature',
        headline: 'See the full analysis.',
        subheadline: 'The numbers are free. Pro adds the written analysis, recommendations and advanced comparisons.',
        benefits: [
          'AI analysis of your numbers',
          'Personalized recommendations',
          'Advanced comparisons',
          'Unlimited runs',
        ],
        cta: `Unlock the full analysis — ${PRO_PRICE_LABEL}`,
        secondary: sec,
      }

    case 'career_plan_locked':
      return {
        eyebrow: 'Pro feature',
        headline: target ? `Take the next step toward your ${target} career.` : 'Take the next step in your career.',
        subheadline:
          target && current
            ? `Turn your ${current} experience into a targeted application for ${target} roles.`
            : 'Get a complete, personalized plan for the career move you are working toward.',
        benefits: [
          'Your complete personalized action plan',
          'Transferable skills identified from your experience',
          'Interview preparation for your target role',
          'Tailor applications to specific openings',
          'Ongoing career coaching with Sarah',
        ],
        cta: `Unlock my career plan — ${PRO_PRICE_LABEL}`,
        secondary: sec,
      }

    case 'general_upgrade':
    default:
      return {
        eyebrow: 'Hayven Pro',
        headline: 'Unlock everything in Hayven.',
        subheadline: 'Unlimited coaching and every tool, for one simple monthly price.',
        benefits: [
          'Unlimited conversations with Sarah',
          'Resume rewrites, tailoring and PDF download',
          'Cover letters and job tracking',
          'Negotiation, interview and career tools',
        ],
        cta: `Upgrade to Pro — ${PRO_PRICE_LABEL}`,
        secondary: sec,
      }
  }
}
