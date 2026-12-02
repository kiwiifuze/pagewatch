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
import { summarize, type CheckResult, type JsonReport } from '../src/summary.ts'
import { startFixtureServer, type FixtureServer } from './fixture-site/server.ts'

const PORT = 4321
const PLAYWRIGHT_CLI = path.resolve('node_modules/@playwright/test/cli.js')
const FIXTURE_CONFIG = path.resolve('tests/fixture-site/pagewatch.config.ts')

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
async function runPagewatch(args: string[]): Promise<Record<string, CheckResult>> {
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

  const { results } = summarize(JSON.parse(stdout) as JsonReport)
  return Object.fromEntries(results.map((result) => [result.page, result]))
}

describe('pagewatch sur le site local', () => {
  it('passe sur une page saine et relève tous les problèmes d’une page cassée', async () => {
    // Premier passage : les références sont créées.
    const results = await runPagewatch(['--update-snapshots=all'])

    expect(results.sain?.status).toBe('ok')
    expect(results.sain?.loadTime).toMatch(/^\d+ ms$/)
    expect(results.visuel?.status).toBe('ok')

    expect(results.casse?.status).toBe('failed')
    const errors = results.casse?.errors.join('\n') ?? ''
    expect(errors).toContain('Erreur JS')
    expect(errors).toContain('HTTP 404')
    expect(errors).toContain('image-alt')
    expect(errors).toContain('liens cassés')
    expect(errors).toContain('/inexistante.html')
  })

  it('échoue quand le temps de chargement dépasse le seuil de la page', async () => {
    const results = await runPagewatch(['--grep', 'lent', '--update-snapshots=all'])

    expect(results.lent?.status).toBe('failed')
    expect(results.lent?.errors.join('\n')).toContain('temps de chargement (seuil 200 ms)')
  })

  it('détecte une régression visuelle par rapport à la référence', async () => {
    server.setVariant('b')
    const results = await runPagewatch(['--grep', 'visuel'])

    expect(results.visuel?.status).toBe('failed')
    expect(results.visuel?.errors.join('\n')).toMatch(/pixels/)
  })
})
