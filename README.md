# pagewatch

Surveillance de **mes propres sites web** avec [Playwright](https://playwright.dev) : à chaque
passage, chaque page est vérifiée en mobile et en bureau.

- **Diff visuel** : capture pleine page comparée à une référence versionnée (seuil réglable,
  zones dynamiques masquables) ;
- **Erreurs console et réseau** : erreurs JavaScript, `console.error`, réponses HTTP ≥ 400,
  requêtes en échec ;
- **Accessibilité** : [axe-core](https://github.com/dequelabs/axe-core) (WCAG 2.x A/AA), échec sur
  les violations `critical` et `serious` ;
- **Liens cassés** : les liens de la page vers vos domaines (jamais vers un site tiers) ;
- **Temps de chargement** : toujours relevé, bloquant si vous fixez un seuil.

Un rapport HTML montre, pour chaque page, la référence, la capture actuelle et leur différence, la
liste des violations d'accessibilité et des erreurs relevées, ainsi que le temps de chargement.
En CI, chaque exécution est publiée sur GitHub Pages et une régression ouvre une issue GitHub.

> Statut : **V1 en cours** ([périmètre par version](docs/architecture.md#2-périmètre-par-version)).

## Démarrer

Prérequis : Node ≥ 22 et pnpm.

```sh
pnpm install
pnpm exec playwright install chromium
pnpm watch          # vérifie les pages de pagewatch.config.ts
pnpm report         # ouvre le dernier rapport HTML
```

Au premier lancement, aucune référence n'existe : Playwright les crée et signale le test en échec.
Relancer `pnpm watch` compare alors à ces références.

## Configurer les pages surveillées

Tout se passe dans [`pagewatch.config.ts`](pagewatch.config.ts) :

```ts
export default defineConfig({
  allowedHosts: ['mon-site.fr'], // seuls domaines que pagewatch a le droit de visiter
  viewports: {
    // facultatif : mobile 390×844 et bureau 1440×900 par défaut
    mobile: { width: 390, height: 844, isMobile: true },
    desktop: { width: 1440, height: 900 },
  },
  visual: { maxDiffPixelRatio: 0.01 }, // part de pixels différents tolérée (1 %)
  a11y: { failOn: ['critical', 'serious'] },
  links: { check: true }, // liens vers allowedHosts (actif par défaut)
  performance: { maxLoadMs: 3000 }, // facultatif : sans seuil, temps seulement affiché
  pages: [
    {
      name: 'accueil', // nomme les captures : minuscules, chiffres, tirets
      url: 'https://mon-site.fr/',
      mask: ['.date-du-jour'], // zones dynamiques à masquer
      ignoreConsole: ['favicon.ico', /quota/i], // erreurs connues et acceptées
      ignoreLinks: ['/deconnexion'], // liens à ne jamais suivre
      maxLoadMs: 5000, // surcharge par page (comme checkLinks, maxDiffPixelRatio, failOn)
    },
  ],
})
```

Une URL hors de `allowedHosts`, ou en HTTP hors machine locale, est refusée au chargement.
pagewatch ne remplit aucun formulaire et ne saisit aucun identifiant : il ne voit que les pages
publiques.

## Références visuelles

Les captures de référence sont rangées dans `baselines/<plateforme>/<viewport>/<page>.png`.
Le rendu des polices diffère entre systèmes : **seules les références Linux sont versionnées**,
car la surveillance planifiée tourne sous Linux.

- **En CI** : lancer le workflow **Mise à jour des références** (onglet Actions). Il régénère
  `baselines/linux` et ouvre une PR ; on relit les images avant de fusionner. Prérequis une seule
  fois : _Settings → Actions → General → Allow GitHub Actions to create and approve pull requests_.
- **En local** : `pnpm watch:update` régénère les références de votre système (non versionnées),
  utile pour mettre au point la config.

La surveillance planifiée ne modifie jamais les références.

## Surveillance planifiée

Le workflow [`monitor.yml`](.github/workflows/monitor.yml) tourne toutes les 6 heures (et à la
demande). À chaque exécution :

1. le rapport HTML est publié sur GitHub Pages (branche `gh-pages`) ; la page d'accueil liste les
   30 dernières exécutions avec leur statut et leurs problèmes ;
2. en cas de régression, une issue `pagewatch` est ouverte (ou commentée si elle l'est déjà), avec
   le lien vers le rapport ; elle est fermée automatiquement au retour au vert ;
3. le job échoue s'il y a régression.

Mise en place, une seule fois : après la première exécution, _Settings → Pages → Build and
deployment → Deploy from a branch → `gh-pages` / `(root)`_. Les rapports sont alors à l'adresse
`https://<compte>.github.io/<dépôt>/`. Coût : 0 € sur un dépôt public, seul `GITHUB_TOKEN` est
utilisé.

## Développement

```sh
pnpm test           # Vitest : unitaires + intégration sur un site local (tests/fixture-site)
pnpm lint           # oxlint
pnpm typecheck      # tsc
pnpm format         # Prettier
```

Les tests d'intégration lancent pagewatch sur des pages locales volontairement cassées (erreur
JS, image sans `alt`, ressource en 404, lien mort, bloc déplacé, page trop lente) et vérifient que
chaque régression est détectée. Aucun test ne dépend d'un vrai site.

Architecture et décisions : [docs/architecture.md](docs/architecture.md).

## Licence

[MIT](LICENSE)
