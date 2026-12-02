import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // `src/checks.spec.ts` est une spec Playwright, pas un test Vitest.
    include: ['tests/**/*.test.ts'],
    // Les tests d'intégration lancent Playwright : quelques dizaines de secondes.
    testTimeout: 120_000,
    hookTimeout: 30_000,
  },
})
