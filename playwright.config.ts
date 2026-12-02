/**
 * Config Playwright dérivée de `pagewatch.config.ts` : un projet par viewport, références
 * rangées par plateforme (seules celles de Linux, générées en CI, sont versionnées).
 */
import path from 'node:path'
import { defineConfig } from '@playwright/test'
import { config, configDir } from './src/load-config.ts'

const baselineDir = path.resolve(configDir, config.baselineDir).replaceAll('\\', '/')

export default defineConfig({
  testDir: 'src',
  testMatch: 'checks.spec.ts',
  snapshotPathTemplate: `${baselineDir}/{platform}/{projectName}/{arg}{ext}`,
  // Une page à la fois : aucune charge particulière sur les sites surveillés.
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // JSON : lu par scripts/publish-report.ts et scripts/issue-body.ts.
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['json', { outputFile: 'pagewatch-results.json' }],
  ],
  projects: Object.entries(config.viewports).map(([name, viewport]) => ({
    name,
    use: {
      viewport: { width: viewport.width, height: viewport.height },
      isMobile: viewport.isMobile ?? false,
      hasTouch: viewport.isMobile ?? false,
    },
  })),
  use: {
    browserName: 'chromium',
    deviceScaleFactor: 1,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
})
