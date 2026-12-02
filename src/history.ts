/**
 * Historique des exécutions publiées sur GitHub Pages : liste (`runs.json`) et page d'index.
 * Le rapport HTML complet de chaque exécution est rangé dans `runs/<id>/`.
 */
import type { RunSummary } from './summary.ts'
import { headlines } from './summary.ts'

/** Nombre d'exécutions conservées (cron toutes les 6 h : environ une semaine). */
export const KEEP_RUNS = 30

export interface RunEntry {
  id: string
  /** Date ISO 8601 de l'exécution. */
  date: string
  ok: boolean
  total: number
  failed: number
  /** Une ligne par page × viewport en échec : « page (viewport) : problème ; problème ». */
  problems: string[]
  /** Lien vers l'exécution GitHub Actions. */
  runUrl: string
}

export function toEntry(id: string, date: string, runUrl: string, summary: RunSummary): RunEntry {
  return {
    id,
    date,
    ok: summary.ok,
    total: summary.total,
    failed: summary.failed,
    problems: summary.results
      .filter((r) => r.status === 'failed')
      .map((r) => `${r.page} (${r.viewport}) : ${headlines(r).join(' ; ')}`),
    runUrl,
  }
}

/**
 * Ajoute une exécution en tête (en remplaçant une entrée de même id, cas d'une relance) et
 * renvoie l'historique tronqué ainsi que les entrées retirées, dont il faut supprimer le rapport.
 */
export function addRun(
  history: RunEntry[],
  entry: RunEntry,
  keep = KEEP_RUNS,
): { history: RunEntry[]; removed: RunEntry[] } {
  const all = [entry, ...history.filter((run) => run.id !== entry.id)]
  return { history: all.slice(0, keep), removed: all.slice(keep) }
}

export function renderIndex(history: RunEntry[], title = 'pagewatch'): string {
  const [latest] = history
  const rows = history
    .map(
      (run) => `      <tr>
        <td>${run.ok ? '✅' : '❌'}</td>
        <td><a href="runs/${escape(run.id)}/">${escape(formatDate(run.date))}</a></td>
        <td>${run.total - run.failed} / ${run.total}</td>
        <td>${run.problems.map(escape).join('<br />') || '—'}</td>
        <td><a href="${escape(run.runUrl)}">GitHub</a></td>
      </tr>`,
    )
    .join('\n')

  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escape(title)} — rapports</title>
    <style>
      body { font: 16px/1.5 system-ui, sans-serif; margin: 2rem auto; max-width: 64rem; padding: 0 1rem; color: #1f2328; }
      table { border-collapse: collapse; width: 100%; }
      th, td { border-bottom: 1px solid #d0d7de; padding: 0.5rem; text-align: left; vertical-align: top; }
      td:first-child { text-align: center; }
      a { color: #0969da; }
      .statut { font-size: 1.25rem; }
    </style>
  </head>
  <body>
    <h1>${escape(title)}</h1>
    <p class="statut">${
      latest
        ? `Dernière vérification : ${latest.ok ? '✅ tout est vert' : `❌ ${latest.failed} vérification(s) en échec`} (${escape(formatDate(latest.date))})`
        : 'Aucune exécution publiée.'
    }</p>
    <table>
      <thead>
        <tr><th>Statut</th><th>Rapport</th><th>Réussies</th><th>Problèmes</th><th>Exécution</th></tr>
      </thead>
      <tbody>
${rows}
      </tbody>
    </table>
  </body>
</html>
`
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })
}

function escape(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}
