import Anthropic from '@anthropic-ai/sdk'

export type SalaryData = {
  p25: number
  p50: number
  p75: number
  p90: number
  insight: string
  negotiationTip: string
  topPayingCities: { city: string; median: number }[]
  topPayingIndustries: { industry: string; median: number }[]
}

const SALARY_FETCH_TIMEOUT_MS = 8000
const SALARY_FETCH_ATTEMPTS = 2
const SALARY_RETRY_DELAY_MS = 200

let client: Anthropic | null = null
function getClient() {
  if (!client) client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  return client
}

function isPositivePay(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

function readNamedPayList(
  value: unknown,
  nameKey: 'city' | 'industry',
): { name: string; median: number }[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`Salary data is missing ${nameKey} pay rows`)
  }

  return value.map((row, index) => {
    if (!row || typeof row !== 'object') {
      throw new Error(`Salary data ${nameKey} row ${index} is invalid`)
    }
    const record = row as Record<string, unknown>
    const name = record[nameKey]
    if (typeof name !== 'string' || !name.trim() || !isPositivePay(record.median)) {
      throw new Error(`Salary data ${nameKey} row ${index} is missing a name or positive median`)
    }
    return { name: name.trim(), median: record.median }
  })
}

export function parseSalaryData(raw: unknown): SalaryData {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Salary data is not an object')
  }

  const parsed = raw as Record<string, unknown>
  if (!isPositivePay(parsed.p25) || !isPositivePay(parsed.p50) || !isPositivePay(parsed.p75) || !isPositivePay(parsed.p90)) {
    throw new Error('Salary data is missing positive percentile pay fields')
  }
  if (parsed.p25 > parsed.p50 || parsed.p50 > parsed.p75 || parsed.p75 > parsed.p90) {
    throw new Error('Salary data percentiles are out of order')
  }
  if (typeof parsed.insight !== 'string' || !parsed.insight.trim()) {
    throw new Error('Salary data is missing insight text')
  }
  if (typeof parsed.negotiationTip !== 'string' || !parsed.negotiationTip.trim()) {
    throw new Error('Salary data is missing negotiation tip text')
  }

  return {
    p25: parsed.p25,
    p50: parsed.p50,
    p75: parsed.p75,
    p90: parsed.p90,
    insight: parsed.insight.trim(),
    negotiationTip: parsed.negotiationTip.trim(),
    topPayingCities: readNamedPayList(parsed.topPayingCities, 'city').map(row => ({
      city: row.name,
      median: row.median,
    })),
    topPayingIndustries: readNamedPayList(parsed.topPayingIndustries, 'industry').map(row => ({
      industry: row.name,
      median: row.median,
    })),
  }
}

function errorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined
  const status = (error as { status?: unknown }).status
  return typeof status === 'number' ? status : undefined
}

function isRetryableSalaryError(error: unknown): boolean {
  const status = errorStatus(error)
  if (status === 429 || (typeof status === 'number' && status >= 500)) return true

  const name = error instanceof Error ? error.name : ''
  if (name === 'AbortError' || name === 'TimeoutError' || name === 'APIConnectionTimeoutError') return true

  const message = error instanceof Error ? error.message : String(error)
  return /timeout|timed out|aborted|429|malformed|no json|salary data|unexpected token|json/i.test(message)
}

// Constrain the response shape before validating the pay amounts and text locally.
function requiredObject(properties: Record<string, unknown>) {
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false }
}

function payRows(key: 'city' | 'industry') {
  return {
    type: 'array',
    items: requiredObject({ [key]: { type: 'string' }, median: { type: 'integer' } }),
  }
}

const salarySchema = requiredObject({
  p25: { type: 'integer' },
  p50: { type: 'integer' },
  p75: { type: 'integer' },
  p90: { type: 'integer' },
  insight: { type: 'string' },
  negotiationTip: { type: 'string' },
  topPayingCities: payRows('city'),
  topPayingIndustries: payRows('industry'),
})

async function requestSalaryPayload(prompt: string): Promise<SalaryData> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), SALARY_FETCH_TIMEOUT_MS)

  try {
    const msg = await getClient().messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 800,
      output_config: { format: { type: 'json_schema', schema: salarySchema } },
      messages: [{ role: 'user', content: prompt }],
    }, {
      timeout: SALARY_FETCH_TIMEOUT_MS,
      signal: controller.signal,
      maxRetries: 0,
    })

    const text = msg.content[0]?.type === 'text' ? msg.content[0].text : ''
    const match = text.match(/\{[\s\S]*\}/)
    if (!match) throw new Error('No JSON in response')

    try {
      return parseSalaryData(JSON.parse(match[0]))
    } catch (error) {
      if (error instanceof SyntaxError) throw new Error('Malformed salary JSON')
      throw error
    }
  } finally {
    clearTimeout(timer)
  }
}

export async function fetchSalaryData(role: string, context: string): Promise<SalaryData> {
  const prompt = `You are a compensation data expert. Return ONLY valid JSON, no markdown, no explanation.

Role: ${role}
Context hint: ${context}

Return this exact JSON structure with realistic US compensation data (salaries in USD integers):
{
  "p25": 75000,
  "p50": 95000,
  "p75": 120000,
  "p90": 150000,
  "insight": "2-3 sentence market insight about compensation trends for this role in the current US market",
  "negotiationTip": "1 specific, actionable negotiation tip tailored to this role",
  "topPayingCities": [
    { "city": "San Francisco, CA", "median": 140000 },
    { "city": "New York, NY", "median": 130000 },
    { "city": "Seattle, WA", "median": 125000 },
    { "city": "Boston, MA", "median": 115000 },
    { "city": "Austin, TX", "median": 105000 }
  ],
  "topPayingIndustries": [
    { "industry": "Technology", "median": 140000 },
    { "industry": "Finance", "median": 130000 },
    { "industry": "Healthcare", "median": 110000 },
    { "industry": "Consulting", "median": 120000 },
    { "industry": "Government", "median": 95000 }
  ]
}`

  let lastError: unknown
  for (let attempt = 1; attempt <= SALARY_FETCH_ATTEMPTS; attempt++) {
    try {
      return await requestSalaryPayload(prompt)
    } catch (error) {
      lastError = error
      const retry = attempt < SALARY_FETCH_ATTEMPTS && isRetryableSalaryError(error)
      console.error(`Salary data fetch attempt ${attempt} failed for ${role}`, error)
      if (!retry) break
      await new Promise(resolve => setTimeout(resolve, SALARY_RETRY_DELAY_MS))
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Salary data fetch failed')
}
