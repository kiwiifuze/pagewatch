/**
 * Configuration de pagewatch : types, valeurs par défaut et contrôles.
 *
 * `defineConfig` est appelé dans `pagewatch.config.ts`. Une erreur de config est levée dès le
 * chargement, avant le lancement du moindre navigateur.
 */

/** Niveaux d'impact d'axe-core, du plus grave au moins grave. */
export type A11yImpact = 'critical' | 'serious' | 'moderate' | 'minor'

export interface Viewport {
  width: number
  height: number
  /** Émule un appareil tactile mobile (balise viewport, événements tactiles). */
  isMobile?: boolean
}

/** Motif d'erreur console/réseau à ignorer : sous-chaîne ou expression régulière. */
export type IgnorePattern = string | RegExp

export interface PageInput {
  /** Identifiant de la page, utilisé pour nommer les captures : minuscules, chiffres, tirets. */
  name: string
  url: string
  /** Sélecteurs CSS des zones dynamiques à masquer sur la capture. */
  mask?: string[]
  /** Erreurs console/réseau connues et acceptées. */
  ignoreConsole?: IgnorePattern[]
  /** Surcharge du seuil visuel global. */
  maxDiffPixelRatio?: number
  /** Surcharge des niveaux d'accessibilité bloquants. */
  failOn?: A11yImpact[]
  /** Surcharge de la vérification des liens. */
  checkLinks?: boolean
  /** Liens à ne pas vérifier (sous-chaîne ou RegExp de l'URL), par exemple une déconnexion. */
  ignoreLinks?: IgnorePattern[]
  /** Surcharge du seuil de temps de chargement, en millisecondes. */
  maxLoadMs?: number
}

export interface ConfigInput {
  /** Domaines que pagewatch a le droit de visiter (les sites du propriétaire). */
  allowedHosts: string[]
  /** Tailles d'écran : un projet Playwright par entrée. */
  viewports?: Record<string, Viewport>
  visual?: { maxDiffPixelRatio?: number }
  a11y?: { failOn?: A11yImpact[] }
  /** Liens de la page vers les domaines autorisés (jamais vers des sites tiers). Actif par défaut. */
  links?: { check?: boolean }
  /** Temps de chargement : toujours mesuré, bloquant seulement si un seuil est fixé. */
  performance?: { maxLoadMs?: number }
  /** Dossier des références, relatif à la racine du projet. */
  baselineDir?: string
  pages: PageInput[]
}

export interface ResolvedPage {
  name: string
  url: string
  mask: string[]
  ignoreConsole: IgnorePattern[]
  maxDiffPixelRatio: number
  failOn: A11yImpact[]
  checkLinks: boolean
  ignoreLinks: IgnorePattern[]
  /** Absent : temps de chargement relevé sans seuil. */
  maxLoadMs?: number
}

export interface ResolvedConfig {
  allowedHosts: string[]
  viewports: Record<string, Viewport>
  baselineDir: string
  pages: ResolvedPage[]
}

export const DEFAULT_VIEWPORTS: Record<string, Viewport> = {
  mobile: { width: 390, height: 844, isMobile: true },
  desktop: { width: 1440, height: 900 },
}

const DEFAULT_MAX_DIFF_PIXEL_RATIO = 0.01
const DEFAULT_FAIL_ON: A11yImpact[] = ['critical', 'serious']
const NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

export function defineConfig(input: ConfigInput): ResolvedConfig {
  const allowedHosts = input.allowedHosts.map((host) => host.toLowerCase())
  if (allowedHosts.length === 0) {
    throw new Error('pagewatch : `allowedHosts` doit lister au moins un domaine.')
  }

  const viewports = input.viewports ?? DEFAULT_VIEWPORTS
  if (Object.keys(viewports).length === 0) {
    throw new Error('pagewatch : `viewports` doit contenir au moins une taille d’écran.')
  }

  if (input.pages.length === 0) {
    throw new Error('pagewatch : `pages` doit contenir au moins une page.')
  }

  const seen = new Set<string>()
  const pages = input.pages.map((page): ResolvedPage => {
    if (!NAME_PATTERN.test(page.name)) {
      throw new Error(
        `pagewatch : nom de page invalide « ${page.name} » (minuscules, chiffres et tirets).`,
      )
    }
    if (seen.has(page.name)) {
      throw new Error(`pagewatch : nom de page en double « ${page.name} ».`)
    }
    seen.add(page.name)
    checkUrl(page.url, allowedHosts)

    const maxDiffPixelRatio =
      page.maxDiffPixelRatio ?? input.visual?.maxDiffPixelRatio ?? DEFAULT_MAX_DIFF_PIXEL_RATIO
    if (maxDiffPixelRatio < 0 || maxDiffPixelRatio > 1) {
      throw new Error(`pagewatch : seuil visuel hors de [0, 1] pour « ${page.name} ».`)
    }

    const maxLoadMs = page.maxLoadMs ?? input.performance?.maxLoadMs
    if (maxLoadMs !== undefined && !(maxLoadMs > 0)) {
      throw new Error(`pagewatch : seuil de chargement invalide pour « ${page.name} ».`)
    }

    return {
      name: page.name,
      url: page.url,
      mask: page.mask ?? [],
      ignoreConsole: page.ignoreConsole ?? [],
      maxDiffPixelRatio,
      failOn: page.failOn ?? input.a11y?.failOn ?? DEFAULT_FAIL_ON,
      checkLinks: page.checkLinks ?? input.links?.check ?? true,
      ignoreLinks: page.ignoreLinks ?? [],
      ...(maxLoadMs !== undefined && { maxLoadMs }),
    }
  })

  return {
    allowedHosts,
    viewports,
    baselineDir: input.baselineDir ?? 'baselines',
    pages,
  }
}

/** Refuse toute URL hors des domaines autorisés, et le HTTP en clair hors machine locale. */
function checkUrl(raw: string, allowedHosts: string[]): void {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Error(`pagewatch : URL invalide « ${raw} ».`)
  }

  if (!allowedHosts.includes(url.hostname)) {
    throw new Error(
      `pagewatch : « ${url.hostname} » n’est pas dans \`allowedHosts\`. ` +
        'pagewatch ne surveille que vos propres sites.',
    )
  }

  const isLocal = LOCAL_HOSTS.has(url.hostname)
  if (url.protocol !== 'https:' && !(isLocal && url.protocol === 'http:')) {
    throw new Error(`pagewatch : « ${raw} » doit être en HTTPS (HTTP accepté en local seulement).`)
  }
}

/** Vrai si le message correspond à l'un des motifs ignorés. */
export function isIgnored(message: string, patterns: IgnorePattern[]): boolean {
  return patterns.some((pattern) =>
    typeof pattern === 'string' ? message.includes(pattern) : pattern.test(message),
  )
}
