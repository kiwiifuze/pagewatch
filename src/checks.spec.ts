/**
 * Un test par page de la config ; Playwright le rejoue pour chaque viewport (un projet chacun).
 * Les vérifications sont « soft » : une page en échec rapporte tous ses problèmes d'un coup.
 */
import AxeBuilder from '@axe-core/playwright'
import { expect } from '@playwright/test'
import { isIgnored, type A11yImpact } from './config.ts'
import { test } from './fixtures.ts'
import { config } from './load-config.ts'

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

for (const target of config.pages) {
  test(target.name, async ({ page, pageErrors }, testInfo) => {
    // 1. Chargement
    const response = await page.goto(target.url, { waitUntil: 'networkidle' })
    if (!response) throw new Error(`Aucune réponse pour ${target.url}`)
    expect(response.status(), `statut HTTP de ${target.url}`).toBeLessThan(400)

    // 2. Visuel : comparaison avec la référence (baselines/<plateforme>/<viewport>/<page>.png)
    await expect.soft(page).toHaveScreenshot(`${target.name}.png`, {
      fullPage: true,
      animations: 'disabled',
      mask: target.mask.map((selector) => page.locator(selector)),
      maxDiffPixelRatio: target.maxDiffPixelRatio,
    })

    // 3. Accessibilité : toutes les violations jointes, seules celles de `failOn` bloquent
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
    await testInfo.attach('accessibilite.json', {
      body: JSON.stringify(violations, null, 2),
      contentType: 'application/json',
    })
    const blocking = violations
      .filter((v) => v.impact && target.failOn.includes(v.impact as A11yImpact))
      .map((v) => `${v.id} (${v.impact}) : ${v.help} — ${v.nodes.length} élément(s)`)
    expect.soft(blocking, 'violations d’accessibilité').toEqual([])

    // 4. Console et réseau, relevés pendant tout le test
    const errors = pageErrors.filter((error) => !isIgnored(error, target.ignoreConsole))
    if (errors.length > 0) {
      await testInfo.attach('erreurs.txt', { body: errors.join('\n'), contentType: 'text/plain' })
    }
    expect.soft(errors, 'erreurs console/réseau').toEqual([])
  })
}
