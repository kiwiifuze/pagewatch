# pagewatch

Surveillance de **mes propres sites web** avec [Playwright](https://playwright.dev) : à chaque
passage, chaque page est vérifiée en mobile et en bureau.

- **Diff visuel** : capture pleine page comparée à une référence versionnée (seuil réglable,
  zones dynamiques masquables) ;
- **Erreurs console et réseau** : erreurs JavaScript, `console.error`, réponses HTTP ≥ 400,
  requêtes en échec ;
- **Accessibilité** : [axe-core](https://github.com/dequelabs/axe-core) (WCAG 2.x A/AA), échec sur
  les violations `critical` et `serious`.

Un rapport HTML montre, pour chaque page, la référence, la capture actuelle et leur différence, la
liste des violations d'accessibilité et des erreurs relevées.

> Statut : **MVP en cours**. Rapport publié sur GitHub Pages et alerte par issue GitHub viendront
> en V1 ([architecture](docs/architecture.md#2-périmètre-par-version)).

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
  pages: [
    {
      name: 'accueil', // nomme les captures : minuscules, chiffres, tirets
      url: 'https://mon-site.fr/',
      mask: ['.date-du-jour'], // zones dynamiques à masquer
      ignoreConsole: ['favicon.ico', /quota/i], // erreurs connues et acceptées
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
demande). En cas de régression il échoue et GitHub envoie un e-mail ; le rapport HTML est
téléchargeable depuis l'exécution (conservé 30 jours). Coût : 0 € sur un dépôt public.

## Développement

```sh
pnpm test           # Vitest : config + intégration sur un site local (tests/fixture-site)
pnpm lint           # oxlint
pnpm typecheck      # tsc
pnpm format         # Prettier
```

Les tests d'intégration lancent pagewatch sur des pages locales volontairement cassées (erreur
JS, image sans `alt`, ressource en 404, bloc déplacé) et vérifient que chaque régression est
détectée. Aucun test ne dépend d'un vrai site.

Architecture et décisions : [docs/architecture.md](docs/architecture.md).

## Licence

[MIT](LICENSE)
