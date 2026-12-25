import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PUT } from '../src/app/api/career-profile/route.ts'
import { careerProfileToRow, sanitizeCareerProfileInput } from '../src/lib/career-profile.ts'

function row(profile) {
  const fields = careerProfileToRow(sanitizeCareerProfileInput(profile))
  delete fields.career_profile_updated_at
  return fields
}

test('invalid salary changes cannot erase stored pay or write a partial update', async () => {
  globalThis.__db = { user: { id: 'fixture' }, tables: { profiles: [{ id: 'fixture', current_salary_usd: 84000 }] } }
  for (const key of ['currentSalaryUsd', 'targetSalaryUsd']) {
    for (const value of [9500, 5000001, '-84000', '9e4000', '5,50,000', 'salary84000', '', [84000]]) {
      const profile = { [key]: value, location: 'Boston' }
      assert.deepEqual(row(profile), { location: 'Boston' })
      const response = await PUT(new Request('http://localhost/api/career-profile', {
        method: 'PUT', body: JSON.stringify({ profile }),
      }))
      assert.equal(response.status, 400)
      assert.match((await response.json()).message, /salary/i)
    }
  }
  assert.deepEqual(globalThis.__db.tables.profiles, [{ id: 'fixture', current_salary_usd: 84000 }])
})

test('valid compensation can be updated, omitted or explicitly cleared', () => {
  assert.deepEqual(row({ currentSalaryUsd: '$84,000', targetSalaryUsd: '100000' }),
    { current_salary_usd: 84000, target_salary_usd: 100000 })
  assert.deepEqual(row({ currentSalaryUsd: 10000, targetSalaryUsd: 5000000 }),
    { current_salary_usd: 10000, target_salary_usd: 5000000 })
  assert.deepEqual(row({ currentSalaryUsd: null }), { current_salary_usd: null })
  assert.deepEqual(row({}), {})
})
