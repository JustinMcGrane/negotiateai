// Lifecycle email TEMPLATES. Nothing here sends email and nothing is scheduled.
// Sending requires explicit opt-in (profiles.lifecycle_emails = true, default false) and must go through a human-reviewed job.
// Content rules: honest, specific to what the person actually did, no fake urgency or scarcity.

export type LifecycleKind =
  | 'incomplete_onboarding'
  | 'incomplete_resume_analysis'
  | 'saved_resume_reminder'
  | 'career_plan_progress'
  | 'unused_benefits'
  | 'incomplete_checkout'

export interface LifecycleInput {
  firstName?: string | null
  appUrl: string
  targetRole?: string | null
  remainingFreeItems?: string[] // e.g. ['1 resume analysis', 'a cover letter preview']
  completedSteps?: number
  totalSteps?: number
}

export interface LifecycleEmail { subject: string; html: string; text: string }

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

// Only send when the person has explicitly opted in. Defaults to NOT sending.
export function canSendLifecycle(prefs: { lifecycle_emails?: boolean | null; unsubscribed?: boolean | null } | null | undefined): boolean {
  return prefs?.lifecycle_emails === true && prefs?.unsubscribed !== true
}

function wrap(appUrl: string, body: string): string {
  return `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:520px;margin:0 auto;padding:36px 24px;color:#0f172a;line-height:1.7;font-size:15px;">${body}
<p style="font-size:12px;color:#94a3b8;margin:36px 0 0;">You are receiving this because you opted in to Hayven tips. <a href="${appUrl}/unsubscribe" style="color:#94a3b8;">Unsubscribe</a></p></div>`
}

const button = (href: string, label: string) =>
  `<p style="margin:24px 0;"><a href="${href}" style="display:inline-block;background:#0f172a;color:#fff;padding:12px 24px;border-radius:9px;font-size:14px;font-weight:600;text-decoration:none;">${escapeHtml(label)}</a></p>`

export function buildLifecycleEmail(kind: LifecycleKind, input: LifecycleInput): LifecycleEmail {
  const name = escapeHtml((input.firstName ?? '').trim() || 'there')
  const role = input.targetRole ? escapeHtml(input.targetRole) : null
  const u = input.appUrl.replace(/\/$/, '')
  const p = (t: string) => `<p style="margin:0 0 14px;">${t}</p>`

  switch (kind) {
    case 'incomplete_onboarding':
      return mk('Finish setting up Hayven', wrap(u, p(`Hi ${name},`) + p('You started setting up Hayven but did not finish. It takes about a minute, and it lets Sarah focus on what you are actually working toward.') + button(`${u}/onboarding`, 'Pick up where I left off')), 'Finish setting up Hayven: ' + `${u}/onboarding`)
    case 'incomplete_resume_analysis':
      return mk('Your resume analysis is waiting', wrap(u, p(`Hi ${name},`) + p(`You added your resume${role ? ` for ${role} roles` : ''} but did not run the analysis. Your first one is free and takes about 30 seconds.`) + button(`${u}/resume`, 'Analyze my resume')), `Run your free resume analysis: ${u}/resume`)
    case 'saved_resume_reminder':
      return mk('Your saved resume', wrap(u, p(`Hi ${name},`) + p('Your resume is still saved in Hayven. When you are ready to apply, you can reopen it and keep improving it.') + button(`${u}/resume`, 'Open my resume')), `Open your saved resume: ${u}/resume`)
    case 'career_plan_progress': {
      const done = input.completedSteps ?? 0
      const total = input.totalSteps ?? 0
      return mk('Your plan so far', wrap(u, p(`Hi ${name},`) + p(`You have completed ${done} of ${total} steps in your plan${role ? ` toward ${role}` : ''}. Here is where to pick it back up.`) + button(`${u}/dashboard`, 'See my plan')), `You have completed ${done} of ${total} steps: ${u}/dashboard`)
    }
    case 'unused_benefits': {
      const items = (input.remainingFreeItems ?? []).map(escapeHtml)
      const list = items.length ? `<ul style="margin:0 0 14px;padding-left:20px;">${items.map(i => `<li>${i}</li>`).join('')}</ul>` : ''
      return mk('What is still included in your free plan', wrap(u, p(`Hi ${name},`) + p('You still have these included in your free plan:') + list + button(`${u}/dashboard`, 'Go to my dashboard')), `Your free plan still includes: ${(input.remainingFreeItems ?? []).join(', ')} ${u}/dashboard`)
    }
    case 'incomplete_checkout':
      return mk('You did not finish upgrading', wrap(u, p(`Hi ${name},`) + p('You started upgrading to Pro but did not finish. Nothing was charged. If you had a question, just reply to this email.') + button(`${u}/account/billing`, 'Review Pro')), `You did not finish upgrading. Nothing was charged: ${u}/account/billing`)
  }
}

function mk(subject: string, html: string, text: string): LifecycleEmail { return { subject, html, text } }
