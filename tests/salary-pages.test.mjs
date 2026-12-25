import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { register } from 'node:module'

register('./loader.mjs', import.meta.url)

const { SALARY_ROLES, getRoleBySlug } = await import('../src/lib/salaries/roles.ts')
const { fetchSalaryData, parseSalaryData } = await import('../src/lib/salaries/data.ts')

const LIVE_DATA = {
  p25: 180000,
  p50: 240000,
  p75: 310000,
  p90: 420000,
  insight: 'Allergist pay is driven by testing and immunotherapy volume.',
  negotiationTip: 'Negotiate injection-clinic support and call coverage.',
  topPayingCities: [{ city: 'San Francisco, CA', median: 420000 }],
  topPayingIndustries: [{ industry: 'Private practice', median: 400000 }],
}

beforeEach(() => {
  globalThis.__ai = { calls: [], reply: 'ok' }
})

test('allergist and other published salary slugs resolve as known roles', () => {
  assert.equal(getRoleBySlug('allergist')?.title, 'Allergist')
  assert.equal(getRoleBySlug('air-traffic-controller')?.title, 'Air Traffic Controller')
  assert.equal(getRoleBySlug('not-a-real-role-xyz'), undefined)
  assert.ok(SALARY_ROLES.some(role => role.slug === 'allergist'))
})

test('sitemap still lists every salary role, including allergist', () => {
  const sitemapSource = readFileSync(new URL('../src/app/sitemap.ts', import.meta.url), 'utf8')
  assert.match(sitemapSource, /\$\{base\}\/tools\/salaries/)
  assert.match(sitemapSource, /SALARY_ROLES\.map/)
  assert.ok(SALARY_ROLES.some(role => role.slug === 'allergist'))
})

test('unknown salary slugs use notFound metadata and never a role title', async () => {
  const pageSource = readFileSync(new URL('../src/app/tools/salaries/[slug]/page.tsx', import.meta.url), 'utf8')
  assert.match(pageSource, /if \(!role\) notFound\(\)/)
  assert.match(pageSource, /title: 'Page not found \| Hayven'/)
  assert.match(pageSource, /robots: \{ index: false, follow: false \}/)
  assert.match(pageSource, /if \(!role\) \{\s*return \{\s*title: 'Page not found \| Hayven'/s)
  assert.equal(getRoleBySlug('not-a-real-role-xyz'), undefined)
})

test('salary role pages use on-demand ISR and check known roles before notFound', () => {
  const pageSource = readFileSync(new URL('../src/app/tools/salaries/[slug]/page.tsx', import.meta.url), 'utf8')
  assert.match(pageSource, /export const revalidate = 86400/)
  assert.match(pageSource, /export async function generateStaticParams\(\) \{\s*\/\/[\s\S]*?return \[\]\s*\}/)
  assert.doesNotMatch(pageSource, /SALARY_ROLES\.map/)
  assert.doesNotMatch(pageSource, /dynamicParams\s*=\s*false/)

  const roleCheck = pageSource.indexOf('const role = getRoleBySlug(slug)')
  const notFoundCall = pageSource.indexOf('if (!role) notFound()')
  const fetchCall = pageSource.indexOf('await fetchSalaryData(role.title, role.context)')
  assert.ok(roleCheck >= 0 && notFoundCall > roleCheck && fetchCall > notFoundCall)
})

test('known salary pages rethrow fetch failures instead of calling notFound', () => {
  const pageSource = readFileSync(new URL('../src/app/tools/salaries/[slug]/page.tsx', import.meta.url), 'utf8')
  const errorSource = readFileSync(new URL('../src/app/tools/salaries/[slug]/error.tsx', import.meta.url), 'utf8')
  assert.match(pageSource, /const role = getRoleBySlug\(slug\)/)
  assert.match(pageSource, /Salary data fetch failed for known role/)
  assert.match(pageSource, /throw error/)
  assert.doesNotMatch(pageSource, /catch \{\s*notFound\(\)/)
  assert.doesNotMatch(pageSource, /fallbackSalaryData/)
  assert.match(errorSource, /Salary guide temporarily unavailable/)
  assert.doesNotMatch(errorSource, /notFound|noindex|Page not found/)
})

test('valid slug retries a transient failure and then succeeds', async () => {
  globalThis.__ai.createQueue = [
    { fail: 'rate limited', status: 429 },
    { reply: JSON.stringify(LIVE_DATA) },
  ]
  const data = await fetchSalaryData('Allergist', 'allergy context')
  assert.deepEqual(data, LIVE_DATA)
  assert.equal(globalThis.__ai.calls.length, 2)
})

test('valid slug retries malformed JSON and then succeeds', async () => {
  globalThis.__ai.createQueue = [
    { reply: 'sorry, I cannot help with that' },
    { reply: JSON.stringify(LIVE_DATA) },
  ]
  const data = await fetchSalaryData('Allergist', 'allergy context')
  assert.deepEqual(data, LIVE_DATA)
  assert.equal(globalThis.__ai.calls.length, 2)
})

test('malformed, $0, and empty-city salary JSON is rejected', async () => {
  assert.throws(() => parseSalaryData({ ...LIVE_DATA, p50: 0 }), /positive percentile/)
  assert.throws(() => parseSalaryData({ ...LIVE_DATA, topPayingCities: [] }), /city pay rows/)
  assert.throws(() => parseSalaryData({ p25: 180000 }), /positive percentile/)

  globalThis.__ai.createReply = JSON.stringify({
    ...LIVE_DATA,
    p25: 0,
    p50: 0,
    topPayingCities: [],
  })
  await assert.rejects(() => fetchSalaryData('Allergist', 'allergy context'), /Salary data/)
  assert.equal(globalThis.__ai.calls.length, 2)
})

test('persistent salary generation failure throws and never returns synthetic city numbers', async () => {
  globalThis.__ai.fail = 'upstream unavailable'
  globalThis.__ai.status = 503
  await assert.rejects(() => fetchSalaryData('Allergist', 'allergy context'), /upstream unavailable/)
  assert.equal(globalThis.__ai.calls.length, 2)
})

test('fetchSalaryData parses a successful model payload', async () => {
  globalThis.__ai.createReply = JSON.stringify(LIVE_DATA)
  const data = await fetchSalaryData('Allergist', 'allergy context')
  assert.deepEqual(data, LIVE_DATA)
  assert.equal(globalThis.__ai.calls.length, 1)
  assert.equal(globalThis.__ai.calls[0].options.timeout, 8000)
  assert.equal(globalThis.__ai.calls[0].options.maxRetries, 0)
})

test('salary requests use a strict schema for both affected roles and their pay rows', async () => {
  for (const role of ['Neurosurgeon', 'Allergist']) {
    globalThis.__ai.createReply = JSON.stringify(LIVE_DATA)
    await fetchSalaryData(role, 'test context')
    const { format } = globalThis.__ai.calls.at(-1).args.output_config
    assert.equal(format.type, 'json_schema')
    assert.deepEqual([...format.schema.required].sort(), Object.keys(LIVE_DATA).sort())
    assert.equal(format.schema.additionalProperties, false)
    for (const [list, field] of [['topPayingCities', 'city'], ['topPayingIndustries', 'industry']]) {
      const row = format.schema.properties[list].items
      assert.equal(row.additionalProperties, false)
      assert.deepEqual(row.required, [field, 'median'])
      assert.equal(row.properties.median.type, 'integer')
    }
  }
})

test('two malformed salary responses propagate the error so ISR retains the previous page', async () => {
  globalThis.__ai.createReply = '{"p25": 1,}'
  await assert.rejects(fetchSalaryData('Neurosurgeon', 'test context'), /Malformed salary JSON/)
  assert.equal(globalThis.__ai.calls.length, 2)
})

test('salary percentiles can tie but must never decrease', async () => {
  for (const change of [{ p25: 260000 }, { p75: 230000 }, { p90: 290000 }]) {
    assert.throws(() => parseSalaryData({ ...LIVE_DATA, ...change }), /order/)
  }
  const tied = { ...LIVE_DATA, p25: LIVE_DATA.p50 }
  globalThis.__ai.createQueue = [
    { reply: JSON.stringify({ ...LIVE_DATA, p25: 260000 }) },
    { reply: JSON.stringify(tied) },
  ]
  assert.deepEqual(await fetchSalaryData('Allergist', 'allergy context'), tied)
  assert.equal(globalThis.__ai.calls.length, 2)
})
