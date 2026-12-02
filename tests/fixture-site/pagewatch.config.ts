/**
 * Config utilisée par les tests d'intégration, sur le serveur local de `server.ts`.
 * Port et dossier des références sont fournis par le test via des variables d'environnement.
 */
import { defineConfig } from '../../src/config.ts'

const base = `http://127.0.0.1:${process.env.PAGEWATCH_FIXTURE_PORT ?? '4321'}`

export default defineConfig({
  allowedHosts: ['127.0.0.1'],
  viewports: { desktop: { width: 800, height: 600 } },
  baselineDir: process.env.PAGEWATCH_FIXTURE_BASELINES ?? 'baselines',
  pages: [
    { name: 'sain', url: `${base}/sain.html` },
    { name: 'casse', url: `${base}/casse.html` },
    { name: 'visuel', url: `${base}/visuel.html` },
    // Le serveur retarde lent.js de 500 ms : ce seuil doit être dépassé.
    { name: 'lent', url: `${base}/lent.html`, maxLoadMs: 200 },
  ],
})
