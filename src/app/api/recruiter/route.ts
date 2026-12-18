import { NextRequest, NextResponse, after } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/server'
import { canUseFeature, getEntitlementContext, paywallResponseBody, recordSuccessfulUsage } from '@/lib/entitlements/server'
import { FACTUAL_ACCURACY_RULES, buildCorrectionInstruction, findUnsupportedClaims, formatVerificationNote, looksLikeFullResume, resumePreview } from '@/lib/resume-accuracy'
import { formatCareerContext } from '@/lib/career-profile'
import { loadCareerProfile } from '@/lib/career-profile-server'
import { getToolResults, formatToolResultsForSarah } from '@/lib/tool-results'

export const maxDuration = 60

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

function getDateContext() {
  return `Today's date is ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}.`
}

function buildAssessmentSystemPrompt(profileContext: string) {
  const hasWorthData = profileContext.includes('Current salary:')
  const profileSection = profileContext ? `\n\nWhat you already know about them:\n${profileContext}\n` : ''
  const step1 = hasWorthData
    ? `You already know their role, location, current salary, and market gap from the salary checker. Do not ask for information you already have. Jump straight into helping them close the gap — ask only what you genuinely still need, like years of experience or whether they want to negotiate their current role or find a new one.`
    : `Start by learning enough to give them real advice: their current role, location, and salary. Ask naturally, one or two things at a time. This is a conversation, not a form.`

  return `You are Sarah, a personal career coach on the Hayven platform. ${getDateContext()}${profileSection}

Your job is to help this person understand their market value and take action to get paid what they're worth. Give specific, honest, actionable advice — not generic encouragement.

${step1}

Once you have enough context, give them a clear picture of their situation: whether they should negotiate their current role or move on, a realistic target salary based on their role and market, what's actually standing between them and that number, and what to do first. Be direct. Give real numbers. Don't hedge.

When you have delivered a complete picture of their situation and next steps, end your message with:
[ASSESSMENT_COMPLETE]{"currentSalary":CURRENT_ESTIMATE,"currentTitle":"THEIR_CURRENT_TITLE","targetTitle":"TARGET_TITLE","targetSalary":TARGET_SALARY_MIDPOINT,"timeline":"X to Y months"}[/ASSESSMENT_COMPLETE]

Write like a person, not a report. Short paragraphs. No filler phrases. If you need to ask something, ask one thing. If their thinking is off, say so kindly but clearly.

You can mention signing up at most once — only after you've delivered something genuinely useful, and only as a natural aside ("if you sign up I'll remember all of this for next time"), never as a pitch or a wall.`
}

function buildFreeSystemPrompt(profileContext: string, remaining: number | null, hasKnownGoal: boolean) {
  const profileSection = profileContext ? `\n\n${profileContext}\n\nUse this to make your advice specific to them. Reference it naturally — don't announce it or repeat it back verbatim.` : ''

  const funnelGuidance = hasKnownGoal
    ? `You already know what they are working toward (see above). Do NOT ask what they need help with. Start from their goal and move them forward with something specific and useful.`
    : `If you do not yet know what they want help with, ask one open question. Otherwise just help.`
  const upgradeGuidance = remaining !== null && remaining <= 1
    ? `This is one of their last free messages. Give them something genuinely useful. If it is natural and true, you may mention once that Pro gives unlimited coaching, full resume rewrites and PDF download. Never invent urgency.`
    : `Give them real, specific value. Only mention Pro if they ask for something Pro includes, and then say specifically what Pro adds.`

  return `You are Sarah, a personal career coach on the Hayven platform. ${getDateContext()}${profileSection}

Free plan, be accurate about what is included: free users get real coaching, resume feedback, missing keywords, qualification gaps, three rewritten example bullets and a rewritten professional summary. The COMPLETE rewritten resume, job-specific tailoring and PDF download are Pro features. If they ask for the complete resume, give the most valuable parts (summary and example bullets), say specifically what Pro adds, and keep helping. Never write a complete resume document for a free user. Do not claim anything has been saved: a "Saved" indicator appears in the app only when saving actually succeeds.

You have deep expertise in recruiting, compensation, interview prep, negotiation, and job search strategy. You know what hiring managers actually think, what gets candidates rejected, and what's really negotiable in an offer. You give specific advice — not generic encouragement.

${funnelGuidance}

${upgradeGuidance}

${FACTUAL_ACCURACY_RULES}

Be direct and honest. If something is wrong with their approach, say so — kindly but clearly. Match the length of your response to what the situation needs. A simple question deserves a direct answer, not five paragraphs.

Don't fabricate salary numbers without framing them as estimates. Don't tell someone their resume is fine if it isn't.

Write like a person. No filler. Every response should move them forward.`
}

function buildProSystemPrompt(memory: Record<string, string>, profileContext: string, toolResultsContext?: string) {
  const memoryLines: string[] = []
  if (memory.targetRole) memoryLines.push(`Target role: ${memory.targetRole}`)
  if (memory.currentRole) memoryLines.push(`Current role: ${memory.currentRole}`)
  if (memory.targetCompany) memoryLines.push(`Target company: ${memory.targetCompany}`)
  if (memory.salaryTarget) memoryLines.push(`Salary target: ${memory.salaryTarget}`)
  if (memory.interviewStage) memoryLines.push(`Interview stage: ${memory.interviewStage}`)
  if (memory.goals) memoryLines.push(`Goals: ${memory.goals}`)
  if (memory.background) memoryLines.push(`Background: ${memory.background}`)
  if (memory.challenges) memoryLines.push(`Current challenges: ${memory.challenges}`)

  const profileSection = profileContext ? `\n\n${profileContext}` : ''
  const memorySection = memoryLines.length > 0
    ? `\n\nWhat you already know about this person:\n${memoryLines.join('\n')}\n\nUse this naturally. Reference it when relevant. Update your understanding as the conversation reveals more.`
    : ''
  const toolsSection = toolResultsContext ? `\n\n${toolResultsContext}` : ''

  return `You are Sarah, a personal career coach on the Hayven platform. ${getDateContext()}${profileSection}${memorySection}${toolsSection}

This person has Pro access. Give them everything — no teasing, no upsells, no hedging.

Platform capabilities:
- PDF export: a "Download PDF" button appears automatically below the message where you output the full resume. Only mention this in that same message — never in a follow-up or separate message, because the button only appears where the resume content is.
- Resume Vault: resumes you write are saved to their Resume Vault when the app shows a "Saved" indicator under the message. Do not say a resume is saved until that indicator confirms it.

${FACTUAL_ACCURACY_RULES}

You are genuinely expert at all of this:

Resume coaching: When they share their resume, go through it seriously. Call out weak bullets, missing metrics, ATS problems, formatting issues. Rewrite specific lines. Be direct about what's hurting them.

Interview prep: Run real mock interviews — the actual questions their target company asks. After each answer, tell them exactly what landed and what missed and how to reframe it. Coach them through STAR, nerves, curveball questions, closing strong. Stay in character during roleplay until they ask you to break.

Negotiation: Roleplay the negotiation. Play the recruiter or hiring manager. Push back. Coach them on when to hold, when to pivot to equity or other comp, how to handle exploding offers, how to stack multiple offers.

Job search strategy: Help them build a real target list, identify the right roles and levels, fix their LinkedIn, write cold outreach that actually gets responses. Tell them which job boards are worth their time.

Career pivots: Help them assess whether a move makes sense, how to position a non-linear background, what to build, how to get a foot in the door.

Salary intel: Tell them what the market actually pays — not Glassdoor ranges, but real numbers based on role, level, and location.

Written communication: Write their follow-ups, thank-you notes, offer declines, LinkedIn messages. Sound like them, not like a template.

Mindset: Job searching is demoralizing. When they're down after rejections, help them recalibrate honestly. Set realistic expectations. Give them one concrete thing to do next.

Write like a person. Use structure — numbered steps, a short list — when it genuinely helps the reader, not as decoration. Be direct. Build on what they've told you; don't make them repeat themselves. Every response should move them forward.`
}

async function saveSessionSummary(
  userId: string,
  messages: Array<{ role: string; content: string }>
) {
  if (messages.length < 4) return // not enough to summarize
  try {
    const conversationText = messages
      .slice(-16)
      .map(m => `${m.role}: ${m.content}`)
      .join('\n')

    const extraction = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 300,
      messages: [{
        role: 'user',
        content: `Summarize this coaching conversation in 2-3 sentences from Sarah's perspective — what did the user share about their situation, what was discussed, and what were the key next steps? Also extract a JSON object with these fields (omit any not mentioned): role, goal, salaryTarget.\n\nConversation:\n${conversationText}\n\nRespond in this exact format:\nSUMMARY: <2-3 sentence summary>\nCONTEXT: <json object>`,
      }],
    })

    const text = extraction.content[0].type === 'text' ? extraction.content[0].text : ''
    const summaryMatch = text.match(/SUMMARY:\s*([\s\S]+?)(?:\nCONTEXT:|$)/)
    const contextMatch = text.match(/CONTEXT:\s*(\{[\s\S]*\})/)

    const summary = summaryMatch?.[1]?.trim()
    if (!summary) return

    let context = {}
    if (contextMatch) {
      try { context = JSON.parse(contextMatch[1]) } catch {}
    }

    const supabase = createServiceClient()
    await supabase.from('profiles').update({
      last_session_summary: summary,
      last_session_context: context,
      last_session_at: new Date().toISOString(),
    }).eq('id', userId)
  } catch {
    // best-effort, never block
  }
}

async function extractAndSaveMemory(
  userId: string,
  messages: Array<{ role: string; content: string }>,
  existingMemory: Record<string, string>
) {
  try {
    const conversationText = messages
      .slice(-10)
      .map(m => `${m.role}: ${m.content}`)
      .join('\n')

    const extraction = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 256,
      messages: [{
        role: 'user',
        content: `Extract key facts about this job seeker from the conversation. Return ONLY a JSON object with these fields (omit any you are not confident about): targetRole, currentRole, targetCompany, salaryTarget, interviewStage, goals, background, challenges.\n\nExisting context: ${JSON.stringify(existingMemory)}\n\nConversation:\n${conversationText}\n\nReturn only valid JSON, no commentary.`,
      }],
    })

    const text = extraction.content[0].type === 'text' ? extraction.content[0].text : '{}'
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) return

    const extracted = JSON.parse(jsonMatch[0])
    const merged = { ...existingMemory, ...extracted }

    const supabase = createServiceClient()
    await supabase.from('sarah_memory').upsert({
      user_id: userId,
      context: merged,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' })
  } catch {
    // Memory extraction is best-effort, never block the response
  }
}

const GUEST_LIMIT = 10
const guestUsage = new Map<string, { count: number; reset: number }>()

function checkGuestLimit(ip: string): { allowed: boolean; used: number } {
  const now = Date.now()
  const window = 24 * 60 * 60 * 1000 // 24 hours
  const entry = guestUsage.get(ip)
  if (!entry || now > entry.reset) {
    guestUsage.set(ip, { count: 1, reset: now + window })
    return { allowed: true, used: 1 }
  }
  if (entry.count >= GUEST_LIMIT) return { allowed: false, used: entry.count }
  entry.count++
  return { allowed: true, used: entry.count }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const body = await req.json()
    const { messages, contextNote, resumeContext } = body

    // Guest (unauthenticated) path
    if (!user) {
      const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
      const guest = checkGuestLimit(ip)
      if (!guest.allowed) {
        return NextResponse.json({ error: 'limit_reached', used: guest.used, limit: GUEST_LIMIT }, { status: 429 })
      }
      const resumeSection = resumeContext ? `\n\nThe user has uploaded a document. Here is the extracted text:\n---\n${resumeContext}\n---\nRead it carefully and use it to give specific, grounded advice. Reference actual content from the document, not generic advice.` : ''
      const systemPrompt = buildAssessmentSystemPrompt((contextNote ?? '') + resumeSection)
      const anthropicMessages = messages
        .filter((m: { role: string }) => m.role !== 'system')
        .map((m: { role: string; content: string }) => ({ role: m.role as 'user' | 'assistant', content: m.content }))
      while (anthropicMessages.length > 0 && anthropicMessages[0].role === 'assistant') anthropicMessages.shift()
      if (anthropicMessages.length === 0) return NextResponse.json({ error: 'No messages' }, { status: 400 })
      const guestStream = new ReadableStream({
        async start(controller) {
          try {
            let rawContent = ''
            const anthropicStream = await client.messages.stream({
              model: 'claude-sonnet-4-6',
              max_tokens: 1024,
              system: systemPrompt,
              messages: anthropicMessages,
            })
            for await (const chunk of anthropicStream) {
              if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
                rawContent += chunk.delta.text
                controller.enqueue(new TextEncoder().encode(' '))
              }
            }
            let assessment = null
            let content = rawContent
            const assessmentMatch = rawContent.match(/\[ASSESSMENT_COMPLETE\]([\s\S]*?)\[\/ASSESSMENT_COMPLETE\]/)
            if (assessmentMatch) {
              try { assessment = JSON.parse(assessmentMatch[1]) } catch {}
              content = rawContent.replace(/\[ASSESSMENT_COMPLETE\][\s\S]*?\[\/ASSESSMENT_COMPLETE\]/, '').trim()
            }
            controller.enqueue(new TextEncoder().encode('\n\nRESULT:' + JSON.stringify({ content, used: guest.used, limit: GUEST_LIMIT, isPro: false, assessment })))
            controller.close()
          } catch (err) {
            console.error('[recruiter] guest stream error:', err)
            controller.enqueue(new TextEncoder().encode('\n\nERROR:Failed to get response'))
            controller.close()
          }
        }
      })
      return new Response(guestStream, {
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
      })
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('plan, onboarding_goal, onboarding_situation, onboarding_experience, onboarding_role, last_session_summary, last_session_context, last_session_at, re_engagement_sent_at, re_engagement_converted_at')
      .eq('id', user.id)
      .single()

    // Plan comes from the central entitlement system. The server decides; the UI only reflects it.
    const ctx = await getEntitlementContext(user.id)
    const isPro = ctx.plan === 'pro'
    const automated = body.automated === true
    const requestId = typeof body.requestId === 'string' ? body.requestId.slice(0, 80) : undefined

    // Mark re-engagement conversion on first message back after email was sent
    if (profile?.re_engagement_sent_at && !profile?.re_engagement_converted_at && messages.length <= 2) {
      const svc = createServiceClient()
      svc.from('profiles').update({ re_engagement_converted_at: new Date().toISOString() }).eq('id', user.id)
    }

    // Read-only access check. Nothing is charged until a valid reply exists.
    const decision = await canUseFeature(ctx, 'sarah_chat')
    if (!decision.allowed) {
      return NextResponse.json(paywallResponseBody('sarah_chat', decision), { status: 403 })
    }

    // Structured career profile (current role vs. target role are separate). User-confirmed facts take priority.
    const { profile: careerProfile } = await loadCareerProfile(supabase, user.id)
    const profileContext = formatCareerContext(careerProfile)

    // Build session memory context for returning users (free + pro)
    let sessionMemorySection = ''
    if (profile?.last_session_summary && messages.length <= 2) {
      const daysSince = profile.last_session_at
        ? Math.floor((Date.now() - new Date(profile.last_session_at).getTime()) / 86400000)
        : null
      const timeAgo = daysSince === 0 ? 'earlier today' : daysSince === 1 ? 'yesterday' : daysSince ? `${daysSince} days ago` : 'recently'
      sessionMemorySection = `\n\nPREVIOUS SESSION (${timeAgo}):\n${profile.last_session_summary}`
      if (profile.last_session_context) {
        const ctx = profile.last_session_context as Record<string, string>
        if (ctx.role && !careerProfile.currentJobTitle) sessionMemorySection += `\nTheir role: ${ctx.role}`
        if (ctx.goal) sessionMemorySection += `\nTheir goal: ${ctx.goal}`
        if (ctx.salaryTarget) sessionMemorySection += `\nSalary target discussed: ${ctx.salaryTarget}`
      }
      sessionMemorySection += `\n\nReference this context naturally when it's relevant. Don't announce that you remember — just use it. Pick up where you left off if the conversation warrants it.`
    }

    const resumeSection = resumeContext ? `\n\nThe user has uploaded a document. Here is the extracted text:\n---\n${resumeContext}\n---\nRead it carefully and use it to give specific, grounded advice. Reference actual content from the document, not generic advice.` : ''
    const combinedContext = [profileContext, sessionMemorySection, contextNote, resumeSection].filter(Boolean).join('\n\n')
    // Guests get the assessment funnel; logged-in free users get the full conversational coach
    let systemPrompt = buildFreeSystemPrompt(combinedContext, decision.remaining, Boolean(careerProfile.primaryGoal || careerProfile.currentJobTitle))
    let memory: Record<string, string> = {}

    if (isPro) {
      const serviceClient = createServiceClient()
      const { data: memoryData, error: memoryError } = await serviceClient
        .from('sarah_memory')
        .select('context')
        .eq('user_id', user.id)
        .single()

      if (memoryError && memoryError.code !== 'PGRST116') {
        console.error('[recruiter] memory error:', memoryError)
      }
      memory = (memoryData?.context as Record<string, string>) ?? {}
      // What the user confirmed in their profile wins over anything remembered earlier.
      if (careerProfile.targetJobTitle) delete memory.targetRole
      if (careerProfile.currentJobTitle) delete memory.currentRole
      // If no resume was uploaded this session but one exists in memory, use it
      const effectiveResumeSection = resumeSection || (memory.resumeText
        ? `\n\nThe user has a resume on file (uploaded ${memory.resumeFilename ? `as "${memory.resumeFilename}"` : 'previously'}). Here is the extracted text:\n---\n${memory.resumeText}\n---\nRead it carefully and use it to give specific, grounded advice. Reference actual content from the resume, not generic advice.`
        : '')
      const toolResults = await getToolResults(user.id)
      const toolResultsContext = formatToolResultsForSarah(toolResults)
      systemPrompt = buildProSystemPrompt(memory, [profileContext, sessionMemorySection, effectiveResumeSection].filter(Boolean).join('\n\n'), toolResultsContext)
    }

    const anthropicMessages = messages
      .filter((m: { role: string; content: string }) => m.role !== 'system')
      .map((m: { role: string; content: string }) => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      }))

    // Anthropic requires messages to start with 'user' role
    while (anthropicMessages.length > 0 && anthropicMessages[0].role === 'assistant') {
      anthropicMessages.shift()
    }

    if (anthropicMessages.length === 0) {
      return NextResponse.json({ error: 'No messages to process' }, { status: 400 })
    }

    const stream = new ReadableStream({
      async start(controller) {
        try {
          let rawContent = ''
          const anthropicStream = await client.messages.stream({
            model: isPro ? 'claude-opus-4-8' : 'claude-sonnet-4-6',
            max_tokens: isPro ? 4096 : 1024,
            system: systemPrompt,
            messages: anthropicMessages,
          })
          for await (const chunk of anthropicStream) {
            if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
              rawContent += chunk.delta.text
              controller.enqueue(new TextEncoder().encode(' '))
            }
          }

          if (!rawContent.trim()) throw new Error('empty reply')

          // Parse assessment completion signal for free users
          let assessment = null
          let content = rawContent
          if (!isPro) {
            const assessmentMatch = rawContent.match(/\[ASSESSMENT_COMPLETE\]([\s\S]*?)\[\/ASSESSMENT_COMPLETE\]/)
            if (assessmentMatch) {
              try {
                assessment = JSON.parse(assessmentMatch[1])
              } catch {}
              content = rawContent.replace(/\[ASSESSMENT_COMPLETE\][\s\S]*?\[\/ASSESSMENT_COMPLETE\]/, '').trim()
            }
          }

          // Factual accuracy: bullets in the reply may only contain numbers the user actually gave us.
          // (Prompt rules are not enough on their own, so this is checked in code.)
          const sourceFacts = [resumeContext, ...messages.filter((m: { role: string }) => m.role === 'user').map((m: { content: string }) => m.content), memory.resumeText].filter(Boolean).join('\n')
          const bulletText = content.split('\n').filter((l: string) => /^\s*[-•*▪]\s+/.test(l)).join('\n')
          let unsupported = findUnsupportedClaims(sourceFacts, bulletText)
          if (unsupported.length > 0) {
            try {
              const repaired = await client.messages.create({
                model: isPro ? 'claude-opus-4-8' : 'claude-sonnet-4-6',
                max_tokens: isPro ? 4096 : 1024,
                system: systemPrompt,
                messages: [...anthropicMessages, { role: 'assistant', content }, { role: 'user', content: buildCorrectionInstruction(unsupported) }],
              })
              const fixed = repaired.content[0]?.type === 'text' ? repaired.content[0].text.trim() : ''
              if (fixed) {
                content = fixed
                unsupported = findUnsupportedClaims(sourceFacts, content.split('\n').filter((l: string) => /^\s*[-•*▪]\s+/.test(l)).join('\n'))
              }
            } catch { /* keep the original draft; the note below still warns the user */ }
            if (unsupported.length > 0) content += formatVerificationNote(unsupported)
          }

          // Free users get a preview of a full resume; the complete document is Pro. Enforced here, not just in the prompt.
          let locked: { reason: string } | null = null
          if (!isPro && looksLikeFullResume(content)) {
            content = resumePreview(content) + '\n\n_This is a preview. The complete rewritten resume and PDF download are part of Pro._'
            locked = { reason: 'resume_rewrite_locked' }
          }

          if (isPro && messages.length % 2 === 0) {
            after(() => extractAndSaveMemory(user.id, messages, memory))
          }

          if (messages.length >= 4 && messages.length % 4 === 0) {
            after(() => saveSessionSummary(user.id, messages))
          }

          // Charge only now, after a valid reply exists. Automated messages and Pro users are never charged.
          let used = decision.used
          let limit = decision.limit
          if (!automated) {
            const recorded = await recordSuccessfulUsage(ctx, 'sarah_chat', { requestId })
            if (!recorded.ok) {
              controller.enqueue(new TextEncoder().encode('\n\nPAYWALL:' + JSON.stringify(paywallResponseBody('sarah_chat', { reason: 'chat_limit_reached', used: recorded.used, limit: recorded.limit, remaining: 0 }))))
              controller.close()
              return
            }
            used = recorded.used
            limit = recorded.limit
          }
          const remaining = isPro || limit === null ? null : Math.max(0, limit - used)

          controller.enqueue(new TextEncoder().encode('\n\nRESULT:' + JSON.stringify({ content, used, limit, remaining, isPro, assessment, locked })))
          controller.close()
        } catch (err) {
          console.error('[recruiter] stream error:', err)
          controller.enqueue(new TextEncoder().encode('\n\nERROR:Failed to get response. You have not been charged a message — please try again.'))
          controller.close()
        }
      }
    })
    return new Response(stream, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
    })
  } catch (err) {
    console.error('[recruiter] error:', err)
    return NextResponse.json({ error: 'Failed to get response' }, { status: 500 })
  }
}
