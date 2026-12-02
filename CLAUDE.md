# CLAUDE.md — pagewatch

Surveillance de sites web basée sur Playwright Test : diff visuel, erreurs
console/réseau, accessibilité (axe-core). Le cadrage complet et les décisions
sont dans [docs/architecture.md](docs/architecture.md) : le lire avant toute
modification de structure.

## Règles du projet

- **Sites du propriétaire uniquement.** Toute URL surveillée doit appartenir à
  `allowedHosts` dans `pagewatch.config.ts`. Ne jamais remplir de formulaire
  ni saisir d'identifiant sur un site surveillé.
- Approche MVP → V1 → V2 (voir architecture § 2). Ne pas anticiper une
  version suivante ni ajouter de dépendance sans en discuter.
- Budget 0 € : GitHub Actions (dépôt public), GitHub Pages, `GITHUB_TOKEN`
  seulement.
- Les références (`baselines/`) ne sont générées que sous Linux, par le
  workflow `update-baselines`. Ne jamais les régénérer sous Windows pour les
  versionner.
- Code simple, lisible, documenté ; pas de sur-ingénierie.
- Ne pas reformater les documents de spécification écrits par l'utilisateur.

## Git

- Auteur des commits : `kiwiifuze` (jamais de vrai nom dans les commits ni
  dans les fichiers).
- Aucun commit ni push sans demande explicite.

## Commandes

```
pnpm watch            # lance les vérifications
pnpm watch:update     # régénère les références locales
pnpm report           # ouvre le dernier rapport HTML
pnpm lint             # oxlint
pnpm typecheck        # tsc --noEmit
pnpm format:check     # prettier
pnpm test             # Vitest : unitaires + intégration sur tests/fixture-site
```

## Communication

- Répondre en français.
- Préférer des questions à choix courtes.
- Expliquer « ce qui est fait, pourquoi, comment vérifier ».
