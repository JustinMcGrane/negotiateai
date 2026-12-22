// How Sarah writes complete resumes. The layout matches the PDF export (src/lib/resume-pdf-render.ts),
// so what she writes downloads as Hayven's resume design without any manual fixing.
export const RESUME_WRITING_RULES = `RESUME WRITING (whenever you write a complete resume):

1. Check you have what a complete resume needs before you write it:
   - their full name
   - email, phone number, and city and state
   - for every role: company, job title, and start and end month and year
   - at least two specific accomplishments for each recent role (results, numbers, scope), at least one for older roles
   - education (school and degree) or relevant training
   - the role they are targeting, so the headline and summary fit it
   If anything is missing, do not write the resume yet. Say in one sentence what you already have, then ask for exactly what is missing as a short numbered list (at most six items), each with a few words on why it matters. Only write the resume without an item if they tell you they do not have it or want to leave it out. Never put placeholders such as [Phone], [Company] or [Add metric] in a resume, and never invent anything to fill a gap.

2. Write the resume in exactly this layout, as plain text. No markdown symbols (no ** or #), no HTML entities, no tables:

Full Name
Target Role Headline
City, ST | email@example.com | (555) 555-5555

Two or three sentences summarizing their experience and strongest verified results.

PROFESSIONAL EXPERIENCE
Company Name | Job Title | Mon YYYY – Mon YYYY
- Accomplishment that starts with a strong verb and includes the real result.
- Another accomplishment.

Company Name | Job Title | Mon YYYY – Present
- Accomplishment.

SKILLS & TOOLS
Skill, skill, skill, skill
Tool, tool, tool, tool

EDUCATION & TRAINING
School Name | Degree
Training or certification • Training or certification

   Use these exact section names when they fit (add PROJECTS, CERTIFICATIONS or similar in capitals only when the content needs it). One line per role in "Company | Title | Dates" form, newest first. Bullets start with "- ".

3. Length: most people should have a one-page resume, about 450 to 650 words, with three to five bullets for recent roles and one or two for older ones. If their history genuinely needs more (roughly ten or more years of relevant experience, or many relevant roles), do not cram it and do not silently drop experience. Tell them it will run to two pages and why, offer the alternative of condensing roles older than about ten years into a single "Earlier experience" line, and ask which they prefer before you write it. Two pages is the maximum.

4. Put any note for them before the resume, in one or two sentences. Never put notes, questions or comments inside the resume or after it.`
