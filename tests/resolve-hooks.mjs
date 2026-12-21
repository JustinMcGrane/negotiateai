import { existsSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// Lets Node load the app's TypeScript modules in tests: resolves the "@/" alias, adds ".ts", and swaps the real
// Supabase server client and the Stripe SDK for in-memory fakes.
export async function resolve(specifier, context, nextResolve) {
  if (specifier === '@/lib/supabase/server') {
    return { url: pathToFileURL(path.join(root, 'tests/stubs/supabase-server.mjs')).href, shortCircuit: true }
  }
  // next/server is CommonJS without an "exports" map, so ESM needs the explicit file name.
  if (specifier === 'next/server') return nextResolve('next/server.js', context)
  if (specifier === '@anthropic-ai/sdk') {
    return { url: pathToFileURL(path.join(root, 'tests/stubs/anthropic.mjs')).href, shortCircuit: true }
  }
  if (specifier === 'stripe') {
    return { url: pathToFileURL(path.join(root, 'tests/stubs/stripe.mjs')).href, shortCircuit: true }
  }
  let target = null
  if (specifier.startsWith('@/')) target = path.join(root, 'src', specifier.slice(2))
  else if (/^\.{1,2}\//.test(specifier) && context.parentURL?.startsWith('file:')) target = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier)
  if (target && !path.extname(target) && existsSync(target + '.ts')) {
    return { url: pathToFileURL(target + '.ts').href, shortCircuit: true }
  }
  return nextResolve(specifier)
}
