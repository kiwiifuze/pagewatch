/**
 * Liens cassés : uniquement les liens de la page vers les domaines autorisés, sans crawl.
 * Aucune requête n'est envoyée à un site tiers.
 */
import type { APIRequestContext } from '@playwright/test'
import { isIgnored, type IgnorePattern } from './config.ts'

/** Au-delà, les liens suivants ne sont pas vérifiés (le rapport le signale). */
export const MAX_LINKS = 50

/**
 * Garde les liens HTTP(S) vers un domaine autorisé, sans ancre, sans doublon, hors page courante
 * et hors motifs ignorés.
 */
export function sameSiteLinks(
  hrefs: string[],
  pageUrl: string,
  allowedHosts: string[],
  ignore: IgnorePattern[],
): string[] {
  const current = withoutHash(new URL(pageUrl))
  const links = new Set<string>()

  for (const href of hrefs) {
    let url: URL
    try {
      url = new URL(href, pageUrl)
    } catch {
      continue
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') continue
    if (!allowedHosts.includes(url.hostname)) continue

    const target = withoutHash(url)
    if (target !== current && !isIgnored(target, ignore)) links.add(target)
  }
  return [...links]
}

/** Vérifie chaque lien (HEAD, puis GET si le serveur refuse HEAD) et renvoie ceux en échec. */
export async function findBrokenLinks(
  request: APIRequestContext,
  links: string[],
): Promise<string[]> {
  const broken: string[] = []
  for (const link of links) {
    try {
      let response = await request.head(link, { maxRedirects: 5 })
      if (response.status() === 405 || response.status() === 501) {
        response = await request.get(link, { maxRedirects: 5 })
      }
      if (response.status() >= 400) broken.push(`HTTP ${response.status()} : ${link}`)
    } catch (error) {
      broken.push(`Injoignable : ${link} (${(error as Error).message.split('\n')[0]})`)
    }
  }
  return broken
}

function withoutHash(url: URL): string {
  const copy = new URL(url)
  copy.hash = ''
  return copy.href
}
