import { execFileSync } from 'node:child_process'
import { compileApp } from './app.ts'

/**
 * Compiles the example project once before the e2e tests run.
 * Builds the plugin and compiles the example project once before the e2e
 * tests run.
 *
 * The example project loads the plugin from `dist` (like a real project
 * would), so it has to be rebuilt, otherwise the tests run against a stale
 * build instead of the current source.
 */
export default async function setup() {
  execFileSync('pnpm', ['build'], { stdio: 'inherit' })
  await compileApp()
}
