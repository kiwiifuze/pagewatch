/**
 * Résumé d'une exécution à partir du rapport JSON de Playwright (`pagewatch-results.json`).
 * Sert à l'index des rapports publiés, au corps de l'issue d'alerte et aux tests d'intégration.
 */
import { readFile } from 'node:fs/promises'

/** Sous-ensemble du format JSON de Playwright utilisé ici. */
export interface JsonReport {
  suites: JsonSuite[]
}

interface JsonSuite {
  specs?: {
    title: string
    tests: {
      projectName: string
      status: 'expected' | 'unexpected' | 'flaky' | 'skipped'
      annotations?: { type: string; description?: string }[]
      results: { errors: { message?: string }[] }[]
    }[]
  }[]
  suites?: JsonSuite[]
}

export interface CheckResult {
  page: string
  viewport: string
  /** `flaky` : en échec puis réussi au nouvel essai, compté comme réussi. */
  status: 'ok' | 'failed' | 'flaky' | 'skipped'
  /** Messages d'erreur complets du dernier essai. */
  errors: string[]
  /** Temps de chargement relevé, s'il a pu l'être. */
  loadTime?: string
}

export interface RunSummary {
  ok: boolean
  total: number
  failed: number
  results: CheckResult[]
}

const STATUS: Record<string, CheckResult['status']> = {
  expected: 'ok',
  unexpected: 'failed',
  flaky: 'flaky',
  skipped: 'skipped',
}

export function summarize(report: JsonReport): RunSummary {
  const results: CheckResult[] = []

  const visit = (suite: JsonSuite) => {
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests) {
        const last = test.results.at(-1)
        const loadTime = test.annotations?.find((a) => a.type === 'Chargement')?.description
        results.push({
          page: spec.title,
          viewport: test.projectName,
          status: STATUS[test.status] ?? 'failed',
          errors: (last?.errors ?? []).map((e) => stripAnsi(e.message ?? '')),
          ...(loadTime && { loadTime }),
        })
      }
    }
    for (const child of suite.suites ?? []) visit(child)
  }
  report.suites.forEach(visit)

  const failed = results.filter((r) => r.status === 'failed').length
  return { ok: failed === 0 && results.length > 0, total: results.length, failed, results }
}

/** Première ligne de chaque erreur, sans le préfixe « Error: » : assez pour une alerte. */
export function headlines(result: CheckResult): string[] {
  return result.errors.map((error) =>
    error
      .split('\n')[0]!
      .replace(/^Error:\s*/, '')
      .trim(),
  )
}

/** Lit le rapport JSON ; s'il manque (exécution interrompue), l'exécution compte comme un échec. */
export async function readSummary(file: string): Promise<RunSummary> {
  try {
    return summarize(JSON.parse(await readFile(file, 'utf8')) as JsonReport)
  } catch {
    return { ok: false, total: 0, failed: 0, results: [] }
  }
}

function stripAnsi(text: string): string {
  // oxlint-disable-next-line no-control-regex
  return text.replace(/\u001b\[[0-9;]*m/g, '')
}
