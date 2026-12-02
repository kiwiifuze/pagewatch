/**
 * Corps Markdown de l'issue d'alerte (ou du commentaire), à partir du rapport JSON.
 * Usage : node scripts/issue-body.ts > corps.md   (variables RESULTS_FILE, REPORT_URL, RUN_URL)
 */
import { headlines, readSummary } from '../src/summary.ts'

const summary = await readSummary(process.env.RESULTS_FILE ?? 'pagewatch-results.json')
const reportUrl = process.env.REPORT_URL ?? ''
const runUrl = process.env.RUN_URL ?? ''

const lines = [
  summary.total === 0
    ? '❌ **pagewatch n’a produit aucun résultat** (exécution interrompue ?).'
    : `❌ **${summary.failed} vérification(s) sur ${summary.total} en échec.**`,
  '',
]
for (const result of summary.results.filter((r) => r.status === 'failed')) {
  lines.push(`- **${result.page}** (${result.viewport})`)
  for (const headline of headlines(result)) lines.push(`  - ${headline}`)
}
lines.push('', `[Rapport détaillé](${reportUrl}) · [Exécution GitHub Actions](${runUrl})`)

console.log(lines.join('\n'))
