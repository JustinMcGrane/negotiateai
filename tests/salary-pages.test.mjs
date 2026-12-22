import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { SALARY_ROLES, getRoleBySlug } from '../src/lib/salaries/roles.ts'
import { fetchSalaryData } from '../src/lib/salaries/data.ts'
import {
  fallbackSalaryData,
  isUsableSalaryData,
  resolveSalaryPage,
} from '../src/lib/salaries/page-data.ts'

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

test('unknown salary slugs stay not found', async () => {
  const resolved = await resolveSalaryPage('not-a-real-role-xyz', async () => LIVE_DATA)
  assert.deepEqual(resolved, { status: 'not_found' })
})

test('valid salary slugs render fetched data when generation succeeds', async () => {
  const resolved = await resolveSalaryPage('allergist', async () => LIVE_DATA)
  assert.equal(resolved.status, 'ok')
  if (resolved.status !== 'ok') return
  assert.equal(resolved.role.slug, 'allergist')
  assert.equal(resolved.usedFallback, false)
  assert.deepEqual(resolved.data, LIVE_DATA)
})

test('valid salary slugs stay available when salary generation throws', async () => {
  const resolved = await resolveSalaryPage('allergist', async () => {
    throw new Error('AI regeneration failed')
  })
  assert.equal(resolved.status, 'ok')
  if (resolved.status !== 'ok') return
  assert.equal(resolved.role.slug, 'allergist')
  assert.equal(resolved.usedFallback, true)
  assert.equal(isUsableSalaryData(resolved.data), true)
  assert.deepEqual(resolved.data, fallbackSalaryData(resolved.role))
})

test('valid salary slugs stay available when generated salary data is incomplete', async () => {
  const resolved = await resolveSalaryPage('allergist', async () => ({
    ...LIVE_DATA,
    p50: 0,
    insight: '',
    topPayingCities: [],
  }))
  assert.equal(resolved.status, 'ok')
  if (resolved.status !== 'ok') return
  assert.equal(resolved.usedFallback, true)
  assert.equal(isUsableSalaryData(resolved.data), true)
})

test('fetchSalaryData throws when the model returns no JSON', async () => {
  globalThis.__ai.createReply = 'sorry, I cannot help with that'
  await assert.rejects(() => fetchSalaryData('Allergist', 'allergy context'), /No JSON in response/)
})

test('fetchSalaryData parses a successful model payload', async () => {
  globalThis.__ai.createReply = JSON.stringify(LIVE_DATA)
  const data = await fetchSalaryData('Allergist', 'allergy context')
  assert.deepEqual(data, LIVE_DATA)
  assert.equal(globalThis.__ai.calls.length, 1)
})
