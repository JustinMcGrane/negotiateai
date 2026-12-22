import { fetchSalaryData, type SalaryData } from '@/lib/salaries/data'
import { getRoleBySlug, type SalaryRole } from '@/lib/salaries/roles'

export type SalaryPageResult =
  | { status: 'not_found' }
  | { status: 'ok'; role: SalaryRole; data: SalaryData; usedFallback: boolean }

type SalaryFetcher = (role: string, context: string) => Promise<SalaryData>

const CATEGORY_BANDS: Record<string, Pick<SalaryData, 'p25' | 'p50' | 'p75' | 'p90'>> = {
  Technology: { p25: 95000, p50: 130000, p75: 170000, p90: 220000 },
  Healthcare: { p25: 70000, p50: 95000, p75: 130000, p90: 180000 },
  Aviation: { p25: 45000, p50: 65000, p75: 90000, p90: 120000 },
  Finance: { p25: 80000, p50: 115000, p75: 160000, p90: 220000 },
  Government: { p25: 65000, p50: 95000, p75: 130000, p90: 165000 },
  Trades: { p25: 45000, p50: 65000, p75: 90000, p90: 125000 },
  'Nonprofit & Faith': { p25: 40000, p50: 55000, p75: 75000, p90: 110000 },
  'Human Resources': { p25: 60000, p50: 80000, p75: 105000, p90: 135000 },
}

const PHYSICIAN_BAND = { p25: 220000, p50: 300000, p75: 400000, p90: 520000 }
const PHYSICIAN_TITLES = new Set([
  'Neurosurgeon',
  'Cardiovascular Surgeon',
  'Thoracic Surgeon',
  'Otolaryngologist',
  'Allergist',
  'Sleep Medicine Physician',
  'Anesthesiologist',
])

export function isUsableSalaryData(data: SalaryData): boolean {
  return data.p25 > 0 && data.p50 > 0 && data.p75 > 0 && data.p90 > 0
    && data.insight.trim().length > 0
    && data.negotiationTip.trim().length > 0
    && data.topPayingCities.length > 0
    && data.topPayingIndustries.length > 0
}

export function fallbackSalaryData(role: SalaryRole): SalaryData {
  const band = PHYSICIAN_TITLES.has(role.title)
    ? PHYSICIAN_BAND
    : (CATEGORY_BANDS[role.category] ?? CATEGORY_BANDS.Healthcare)

  return {
    ...band,
    insight: `Estimated ${role.title} pay in the US varies with experience, location, and employer. Use these ranges as a starting point when comparing offers.`,
    negotiationTip: `Compare ${role.title} offers against local market ranges and negotiate base pay, bonus, and benefits together.`,
    topPayingCities: [
      { city: 'San Francisco, CA', median: band.p90 },
      { city: 'New York, NY', median: Math.round(band.p90 * 0.95) },
      { city: 'Seattle, WA', median: Math.round(band.p90 * 0.92) },
      { city: 'Boston, MA', median: Math.round(band.p75 * 1.05) },
      { city: 'Austin, TX', median: band.p75 },
    ],
    topPayingIndustries: [
      { industry: role.category, median: band.p90 },
      { industry: 'Large employers', median: band.p75 },
      { industry: 'Mid-size employers', median: band.p50 },
      { industry: 'Public sector / nonprofit', median: band.p25 },
    ],
  }
}

export async function resolveSalaryPage(
  slug: string,
  fetchData: SalaryFetcher = fetchSalaryData,
): Promise<SalaryPageResult> {
  const role = getRoleBySlug(slug)
  if (!role) return { status: 'not_found' }

  try {
    const data = await fetchData(role.title, role.context)
    if (isUsableSalaryData(data)) {
      return { status: 'ok', role, data, usedFallback: false }
    }
    console.error(`Salary data for ${role.slug} was incomplete; using fallback estimates`)
  } catch (error) {
    console.error(`Salary data fetch failed for ${role.slug}; using fallback estimates`, error)
  }

  return { status: 'ok', role, data: fallbackSalaryData(role), usedFallback: true }
}
