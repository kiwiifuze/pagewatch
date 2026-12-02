/**
 * Fixture `pageErrors` : collecte les erreurs JavaScript, console et réseau pendant tout le test.
 */
import { test as base } from '@playwright/test'

export const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: async ({ page }, use) => {
    const errors: string[] = []

    page.on('pageerror', (error) => errors.push(`Erreur JS : ${error.message}`))
    page.on('console', (message) => {
      // Les « Failed to load resource » doublonnent les réponses HTTP relevées plus bas.
      if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
        errors.push(`Console : ${message.text()}`)
      }
    })
    page.on('requestfailed', (request) => {
      const reason = request.failure()?.errorText ?? 'raison inconnue'
      // Requêtes annulées par le navigateur lui-même (navigation, préchargement) : pas une panne.
      if (reason !== 'net::ERR_ABORTED') {
        errors.push(`Requête échouée : ${request.method()} ${request.url()} (${reason})`)
      }
    })
    page.on('response', (response) => {
      if (response.status() >= 400) {
        errors.push(`HTTP ${response.status()} : ${response.request().method()} ${response.url()}`)
      }
    })

    await use(errors)
  },
})
