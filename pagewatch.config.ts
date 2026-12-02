/**
 * Sites surveillés par pagewatch. Uniquement des pages publiques de mes propres sites :
 * aucune saisie dans les formulaires, aucun identifiant.
 */
import { defineConfig } from './src/config.ts'

export default defineConfig({
  allowedHosts: ['escale.controi.workers.dev'],
  pages: [
    {
      // ESCALE, déconnecté : l'accueil affiche l'écran de connexion.
      name: 'escale-connexion',
      url: 'https://escale.controi.workers.dev/',
    },
  ],
})
