/**
 * Tests d'intégration : lance pagewatch (Playwright) sur le site local de `fixture-site/`
 * et vérifie que chaque type de régression est bien détecté.
 */
import { execFile } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startFixtureServer, type FixtureServer } from './fixture-site/server.ts'

const PORT = 4321
const PLAYWRIGHT_CLI = path.resolve('node_modules/@playwright/test/cli.js')
const FIXTURE_CONFIG = path.resolve('tests/fixture-site/pagewatch.config.ts')

interface Outcome {
  ok: boolean
  errors: string
}

let server: FixtureServer
let tmpDir: string

beforeAll(async () => {
  server = await startFixtureServer(PORT)
  tmpDir = await mkdtemp(path.join(os.tmpdir(), 'pagewatch-'))
})

afterAll(async () => {
  await server?.close()
  if (tmpDir) await rm(tmpDir, { recursive: true, force: true })
})

/** Lance Playwright avec le reporter JSON et renvoie le résultat de chaque page. */
async function runPagewatch(args: string[]): Promise<Record<string, Outcome>> {
  const { stdout } = await promisify(execFile)(
    process.execPath,
    [
      PLAYWRIGHT_CLI,
      'test',
      '--reporter=json',
      `--output=${path.join(tmpDir, 'results')}`,
      ...args,
    ],
    {
      env: {
        ...process.env,
        CI: '', // pas de retry : un seul essai par page
        PAGEWATCH_CONFIG: FIXTURE_CONFIG,
        PAGEWATCH_FIXTURE_PORT: String(PORT),
        PAGEWATCH_FIXTURE_BASELINES: path.join(tmpDir, 'baselines'),
      },
      maxBuffer: 50 * 1024 * 1024,
    },
  ).catch((error: { stdout?: string }) => {
    // Code de sortie ≠ 0 dès qu'une page échoue : le rapport JSON reste sur stdout.
    if (!error.stdout) throw error
    return { stdout: error.stdout }
  })

  const outcomes: Record<string, Outcome> = {}
  const visit = (suite: JsonSuite) => {
    for (const spec of suite.specs ?? []) {
      const results = spec.tests.flatMap((t) => t.results)
      outcomes[spec.title] = {
        ok: spec.ok,
        errors: results.flatMap((r) => r.errors.map((e) => e.message ?? '')).join('\n'),
      }
    }
    for (const child of suite.suites ?? []) visit(child)
  }
  for (const suite of (JSON.parse(stdout) as { suites: JsonSuite[] }).suites) visit(suite)
  return outcomes
}

interface JsonSuite {
  specs?: {
    title: string
    ok: boolean
    tests: { results: { errors: { message?: string }[] }[] }[]
  }[]
  suites?: JsonSuite[]
}

describe('pagewatch sur le site local', () => {
  it('passe sur une page saine et relève tous les problèmes d’une page cassée', async () => {
    // Premier passage : les références sont créées.
    const outcomes = await runPagewatch(['--update-snapshots=all'])

    expect(outcomes.sain?.ok).toBe(true)
    expect(outcomes.visuel?.ok).toBe(true)

    expect(outcomes.casse?.ok).toBe(false)
    const errors = outcomes.casse?.errors ?? ''
    expect(errors).toContain('Erreur JS')
    expect(errors).toContain('HTTP 404')
    expect(errors).toContain('image-alt')
  })

  it('détecte une régression visuelle par rapport à la référence', async () => {
    server.setVariant('b')
    const outcomes = await runPagewatch(['--grep', 'visuel'])

    expect(outcomes.visuel?.ok).toBe(false)
    expect(outcomes.visuel?.errors).toMatch(/pixels/)
  })
})
