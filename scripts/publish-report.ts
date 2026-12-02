/**
 * Ajoute le rapport de l'exécution courante au site publié sur GitHub Pages.
 *
 * Entrée : `SITE_DIR` contient le site déjà publié (vide au premier passage). Le rapport HTML
 * de Playwright est copié dans `runs/<RUN_ID>/`, puis `runs.json` et `index.html` sont
 * régénérés ; les rapports au-delà de KEEP_RUNS sont supprimés. Le workflow pousse ensuite
 * SITE_DIR sur la branche gh-pages.
 *
 * Usage : node scripts/publish-report.ts (variables : voir `env` ci-dessous).
 */
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { addRun, renderIndex, toEntry, type RunEntry } from '../src/history.ts'
import { readSummary } from '../src/summary.ts'

const env = {
  siteDir: process.env.SITE_DIR ?? 'site',
  reportDir: process.env.REPORT_DIR ?? 'playwright-report',
  resultsFile: process.env.RESULTS_FILE ?? 'pagewatch-results.json',
  runId: process.env.RUN_ID ?? `local-${Date.now()}`,
  runUrl: process.env.RUN_URL ?? '',
}

const runsFile = path.join(env.siteDir, 'runs.json')
const previous = JSON.parse(await readFile(runsFile, 'utf8').catch(() => '[]')) as RunEntry[]

const summary = await readSummary(env.resultsFile)
const entry = toEntry(env.runId, new Date().toISOString(), env.runUrl, summary)
const { history, removed } = addRun(previous, entry)

const runDir = path.join(env.siteDir, 'runs', env.runId)
await rm(runDir, { recursive: true, force: true })
await mkdir(runDir, { recursive: true })
await cp(env.reportDir, runDir, { recursive: true }).catch(() =>
  writeFile(path.join(runDir, 'index.html'), '<p>Rapport indisponible pour cette exécution.</p>'),
)
for (const run of removed) {
  await rm(path.join(env.siteDir, 'runs', run.id), { recursive: true, force: true })
}

await writeFile(runsFile, `${JSON.stringify(history, null, 2)}\n`)
await writeFile(path.join(env.siteDir, 'index.html'), renderIndex(history))
// Sans ce fichier, GitHub Pages (Jekyll) ignorerait une partie des fichiers du rapport.
await writeFile(path.join(env.siteDir, '.nojekyll'), '')

console.log(
  `Rapport ${env.runId} publié dans ${env.siteDir} (${entry.ok ? 'vert' : `${entry.failed} échec(s)`}, ` +
    `${history.length} exécution(s) en historique).`,
)
