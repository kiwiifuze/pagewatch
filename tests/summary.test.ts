import { describe, expect, it } from 'vitest'
import { headlines, summarize, type JsonReport } from '../src/summary.ts'

const report: JsonReport = {
  suites: [
    {
      suites: [
        {
          specs: [
            {
              title: 'accueil',
              tests: [
                {
                  projectName: 'mobile',
                  status: 'expected',
                  annotations: [{ type: 'Chargement', description: '420 ms' }],
                  results: [{ errors: [] }],
                },
                {
                  projectName: 'desktop',
                  status: 'unexpected',
                  results: [
                    {
                      errors: [
                        { message: '\u001b[31mError: liens cassés\u001b[39m\n\nExpected: []' },
                        { message: 'Error: erreurs console/réseau\n...' },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
}

describe('summarize', () => {
  it('résume chaque page × viewport et le statut global', () => {
    const summary = summarize(report)
    expect(summary).toMatchObject({ ok: false, total: 2, failed: 1 })
    expect(summary.results[0]).toEqual({
      page: 'accueil',
      viewport: 'mobile',
      status: 'ok',
      errors: [],
      loadTime: '420 ms',
    })
    expect(headlines(summary.results[1]!)).toEqual(['liens cassés', 'erreurs console/réseau'])
  })

  it('compte une page instable (réussie au nouvel essai) comme réussie', () => {
    const flaky: JsonReport = {
      suites: [
        {
          specs: [
            {
              title: 'a',
              tests: [{ projectName: 'mobile', status: 'flaky', results: [{ errors: [] }] }],
            },
          ],
        },
      ],
    }
    expect(summarize(flaky)).toMatchObject({ ok: true, failed: 0 })
  })

  it('considère une exécution sans aucun résultat comme un échec', () => {
    expect(summarize({ suites: [] }).ok).toBe(false)
  })
})
