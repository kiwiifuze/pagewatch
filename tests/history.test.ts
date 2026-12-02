import { describe, expect, it } from 'vitest'
import { addRun, renderIndex, toEntry, type RunEntry } from '../src/history.ts'
import type { RunSummary } from '../src/summary.ts'

const run = (id: string, ok = true): RunEntry => ({
  id,
  date: '2026-12-02T12:00:00.000Z',
  ok,
  total: 2,
  failed: ok ? 0 : 1,
  problems: ok ? [] : ['accueil (mobile) : liens cassés'],
  runUrl: `https://github.com/moi/pagewatch/actions/runs/${id}`,
})

describe('addRun', () => {
  it('ajoute en tête et retire les plus anciennes au-delà de la limite', () => {
    const { history, removed } = addRun([run('2'), run('1')], run('3'), 2)
    expect(history.map((r) => r.id)).toEqual(['3', '2'])
    expect(removed.map((r) => r.id)).toEqual(['1'])
  })

  it('remplace une exécution relancée (même id) au lieu de la dupliquer', () => {
    const { history } = addRun([run('2'), run('1')], run('2', false))
    expect(history.map((r) => [r.id, r.ok])).toEqual([
      ['2', false],
      ['1', true],
    ])
  })
})

describe('toEntry', () => {
  it('résume les pages en échec sur une ligne chacune', () => {
    const summary: RunSummary = {
      ok: false,
      total: 2,
      failed: 1,
      results: [
        { page: 'accueil', viewport: 'mobile', status: 'ok', errors: [] },
        {
          page: 'accueil',
          viewport: 'desktop',
          status: 'failed',
          errors: ['Error: liens cassés\n...', 'Error: violations d’accessibilité\n...'],
        },
      ],
    }
    expect(toEntry('7', '2026-12-02T12:00:00.000Z', 'url', summary).problems).toEqual([
      'accueil (desktop) : liens cassés ; violations d’accessibilité',
    ])
  })
})

describe('renderIndex', () => {
  it('affiche le dernier statut et un lien par rapport, en échappant le HTML', () => {
    const html = renderIndex([
      { ...run('9', false), problems: ['<script>alert(1)</script>'] },
      run('8'),
    ])
    expect(html).toContain('❌ 1 vérification(s) en échec')
    expect(html).toContain('href="runs/9/"')
    expect(html).toContain('href="runs/8/"')
    expect(html).toContain('&lt;script&gt;')
    expect(html).not.toContain('<script>alert')
  })
})
