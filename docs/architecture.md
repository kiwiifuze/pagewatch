# pagewatch — architecture et cadrage

> Statut : cadrage validé le 2026-12-02 ; MVP livré, V1 en cours (décisions V1
> du 2026-12-02 : liens vers les domaines autorisés seulement, seuil de
> chargement optionnel). Ce document fait référence ; toute décision qui s'en
> écarte y est reportée.

## 1. Problème et utilisateur

Un développeur solo qui publie quelques sites personnels ne voit pas les
régressions après un déploiement : mise en page cassée sur mobile, erreur
JavaScript, ressource en 404, perte d'accessibilité. pagewatch passe
régulièrement sur ses **pages publiques** et le prévient.

**Périmètre éthique :** pagewatch ne surveille que les sites de son
propriétaire. Les domaines autorisés sont déclarés dans la config ; toute URL
hors de cette liste fait échouer le chargement de la config. Une seule page à
la fois, sans saisie dans les formulaires et sans identifiants.

## 2. Périmètre par version

| Version | Contenu                                                                                                                                                                                                                                                                                                    |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **MVP** | Pour chaque page × viewport (mobile, bureau) : diff visuel par rapport à une référence, erreurs console et réseau, violations axe-core (critical/serious). Exécution en CLI locale et en cron GitHub Actions. Rapport HTML de Playwright en artefact du workflow. Le workflow échoue en cas de régression. |
| **V1**  | Rapport publié sur GitHub Pages avec historique des exécutions, issue GitHub automatique (ouverte, commentée, puis fermée au retour au vert), liens cassés de la page (sans crawl), temps de chargement relevé.                                                                                            |
| **V2**  | Tendances dans le temps, budgets de performance, mini-crawl d'un site à partir d'une page, reporter maison plus lisible que celui de Playwright.                                                                                                                                                           |

Hors périmètre : surveillance de sites tiers, pages derrière une connexion,
tests fonctionnels (parcours utilisateur), monitoring d'uptime à la minute.

## 3. Choix du moteur : Playwright Test

pagewatch **génère des tests Playwright à partir de la config** au lieu de
réimplémenter un exécuteur. Playwright Test fournit déjà :

- `toHaveScreenshot` : diff pixel, seuils, zones masquées, animations figées ;
- la gestion des références (`--update-snapshots`) ;
- les projets (un par viewport), les retries, le parallélisme et le reporter
  HTML (référence / actuel / diff côte à côte).

Le code propre à pagewatch se limite à : charger et valider la config, une
fixture qui collecte les erreurs console/réseau, l'appel à axe-core, puis (en
V1) la publication du rapport et l'alerte.

Écarté : une CLI maison avec `playwright` + `pixelmatch`, qui ferait plus de
code pour le même résultat au MVP. Un reporter maison reste possible en V2.

## 4. Configuration

Un fichier versionné et typé à la racine, `pagewatch.config.ts` :

```ts
import { defineConfig } from './src/config.ts'

export default defineConfig({
  allowedHosts: ['escale.controi.workers.dev'],
  viewports: {
    // facultatif : valeurs par défaut
    mobile: { width: 390, height: 844, isMobile: true },
    desktop: { width: 1440, height: 900 },
  },
  visual: { maxDiffPixelRatio: 0.01 },
  a11y: { failOn: ['critical', 'serious'] },
  links: { check: true }, // V1 : liens vers allowedHosts seulement
  performance: { maxLoadMs: 3000 }, // V1 : facultatif, sans seuil = informatif
  pages: [
    {
      name: 'escale-connexion',
      url: 'https://escale.controi.workers.dev/',
      mask: [], // sélecteurs CSS des zones dynamiques
      ignoreConsole: [], // sous-chaînes ou RegExp d'erreurs connues et acceptées
      ignoreLinks: [], // liens à ne pas vérifier (ex. une déconnexion)
    },
  ],
})
```

- Les valeurs globales (seuil visuel, `failOn`, liens, `maxLoadMs`) peuvent
  être surchargées par page (`maxDiffPixelRatio`, `failOn`, `checkLinks`,
  `maxLoadMs`).
- `defineConfig` applique les valeurs par défaut et vérifie que chaque URL
  appartient à `allowedHosts` (en HTTPS). Pas de bibliothèque de validation :
  le typage TypeScript et quelques contrôles explicites suffisent.
- La variable d'environnement `PAGEWATCH_CONFIG` permet de désigner un autre
  fichier de config (utilisé par les tests d'intégration).

## 5. Les vérifications

Pour chaque page et chaque viewport, un test Playwright :

1. **Chargement** : `goto` jusqu'à `networkidle`. Une réponse principale ≥ 400
   fait échouer le test.
2. **Temps de chargement** (V1) : `loadEventEnd` de Navigation Timing, affiché
   en annotation dans le rapport. Bloquant seulement si `maxLoadMs` est fixé.
3. **Visuel** : `toHaveScreenshot` pleine page, animations désactivées, zones
   `mask` masquées, seuil `maxDiffPixelRatio`.
4. **Accessibilité** : `@axe-core/playwright` (règles WCAG 2.x A/AA). Les
   violations d'impact listé dans `failOn` font échouer le test ; toutes sont
   jointes au rapport en JSON.
5. **Liens cassés** (V1) : les `<a href>` de la page vers un domaine de
   `allowedHosts` (aucune requête vers un site tiers), sans ancre ni doublon,
   hors `ignoreLinks`, 50 au plus. Requête HEAD (GET si HEAD est refusé) ;
   statut ≥ 400 ou serveur injoignable = lien cassé. Limite connue : une SPA
   qui renvoie 200 pour toute URL ne laisse rien voir.
6. **Console et réseau** : une fixture écoute `pageerror`, `console` (niveau
   `error`), `requestfailed` et les réponses ≥ 400 pendant tout le test. Ce
   qui ne correspond pas à `ignoreConsole` fait échouer le test ; la liste est
   jointe au rapport.

Les vérifications 2 à 6 sont des `expect.soft` : une page en échec rapporte
tous ses problèmes en une seule exécution.

## 6. Références (baselines)

- Versionnées dans `baselines/`, une image par page × viewport.
- **Générées uniquement sous Linux** : le rendu des polices diffère entre
  Windows et Linux, et le cron tourne sous Linux. La mise à jour passe par un
  workflow manuel `update-baselines` qui régénère les images et ouvre une PR.
  On relit la différence d'image dans la PR avant de fusionner.
- Les images sont rangées par plateforme (`baselines/<plateforme>/<viewport>/`) :
  en local (Windows), `pnpm watch` compare à `baselines/win32/`, ignoré par git.
- Le cron ne modifie jamais les références.

## 7. Exécution

| Où    | Commande               | Rôle                                                                     |
| ----- | ---------------------- | ------------------------------------------------------------------------ |
| Local | `pnpm watch`           | Lance les vérifications ; `pnpm report` ouvre le rapport HTML.           |
| Local | `pnpm watch:update`    | Régénère les références locales.                                         |
| CI    | `monitor.yml`          | Cron (toutes les 6 h) et `workflow_dispatch`. Chromium seul.             |
| CI    | `update-baselines.yml` | `workflow_dispatch` : régénère `baselines/` et ouvre une PR.             |
| CI    | `ci.yml`               | Sur push/PR : lint, typecheck, format, tests unitaires et d'intégration. |

Coût : 0 €. Le dépôt est public, donc les minutes GitHub Actions sont gratuites.
Chromium est installé à chaque exécution (pas de cache au MVP, pour rester simple).

## 8. Rapports et alertes

- **MVP** : rapport HTML Playwright en artefact du workflow `monitor`, et
  workflow en échec en cas de régression. L'artefact est remplacé en V1 par
  la publication sur GitHub Pages.
- **V1** : le rapport est publié sur **GitHub Pages** depuis la branche
  `gh-pages` : `runs/<id>/` contient le rapport HTML de chaque exécution,
  `runs.json` l'historique et `index.html` la liste (statut, problèmes, liens).
  Les 30 dernières exécutions sont gardées (une semaine environ). La branche
  est reconstruite en un seul commit poussé en force à chaque passage, pour
  que le dépôt ne grossisse pas. Le résumé vient du rapport JSON de Playwright
  (`pagewatch-results.json`, lu par `src/summary.ts`).
- **V1** : une **issue GitHub** (label `pagewatch`) est ouverte au premier
  échec, commentée aux échecs suivants et fermée au retour au vert, avec le
  lien vers le rapport. L'alerte arrive par e-mail via les notifications
  GitHub. Seul le jeton `GITHUB_TOKEN` du workflow est utilisé, sans aucun
  secret supplémentaire.
- Dans `monitor.yml`, l'étape de vérification est en `continue-on-error` :
  publication et alerte ont lieu même en cas de régression, puis une dernière
  étape fait échouer le job.

## 9. Stack

| Élément       | Choix                                                                   | Pourquoi                                      |
| ------------- | ----------------------------------------------------------------------- | --------------------------------------------- |
| Langage       | TypeScript strict, Node ≥ 22, ESM                                       | Même socle qu'ESCALE, typage de la config.    |
| Paquets       | pnpm                                                                    | Convention des projets.                       |
| Moteur        | `@playwright/test` (Chromium)                                           | Voir § 3.                                     |
| Accessibilité | `@axe-core/playwright`                                                  | Intégration officielle d'axe pour Playwright. |
| Qualité       | oxlint, Prettier, `tsc --noEmit`                                        | Comme ESCALE.                                 |
| Tests         | Vitest pour la config ; Playwright sur une page fixture servie en local | Les tests ne dépendent jamais d'un vrai site. |

Aucune autre dépendance au MVP.

## 10. Structure du dépôt

```
pagewatch/
├── pagewatch.config.ts      # sites surveillés (versionné)
├── playwright.config.ts     # projets mobile/desktop dérivés de la config
├── vitest.config.ts
├── src/
│   ├── config.ts            # defineConfig, valeurs par défaut, contrôles
│   ├── load-config.ts       # charge la config (PAGEWATCH_CONFIG ou défaut)
│   ├── fixtures.ts          # collecte console/réseau
│   ├── links.ts             # liens vers les domaines autorisés
│   ├── summary.ts           # résumé du rapport JSON
│   ├── history.ts           # historique et index GitHub Pages
│   └── checks.spec.ts       # génère un test par page × viewport
├── scripts/
│   ├── publish-report.ts    # ajoute le rapport au site gh-pages
│   └── issue-body.ts        # corps Markdown de l'alerte
├── baselines/linux/         # références versionnées (générées en CI)
├── tests/
│   ├── *.test.ts            # Vitest : config, liens, résumé, historique
│   ├── integration.test.ts  # Vitest : lance pagewatch sur le site local
│   └── fixture-site/        # serveur local, pages saine / cassée / visuelle / lente
├── .github/workflows/       # ci.yml, monitor.yml, update-baselines.yml
├── docs/architecture.md
├── CLAUDE.md
├── README.md
└── LICENSE                  # MIT
```

## 11. Premier client : ESCALE

Site `https://escale.controi.workers.dev`, pages publiques uniquement (par
exemple l'écran de connexion), en mobile et en bureau. Jamais de saisie dans
les formulaires, jamais d'identifiants réels.

## 12. Critères de fin du MVP

- `pnpm watch` passe au vert sur ESCALE en local, et le cron `monitor` passe
  au vert sous Linux.
- Une régression simulée sur la page fixture (élément déplacé, erreur JS,
  image sans `alt`) fait échouer le test correspondant, et le rapport HTML
  l'affiche.
- La CI (lint, typecheck, format, tests) est verte ; le README explique
  l'installation, la configuration et la mise à jour des références.

## 13. Critères de fin de la V1

- Le site fixture fait échouer un lien mort et un temps de chargement au-delà
  du seuil ; un lien vers un site tiers n'est jamais vérifié.
- Le cron publie chaque exécution sur GitHub Pages, l'index liste l'historique.
- Une régression ouvre une issue `pagewatch`, le retour au vert la ferme.
