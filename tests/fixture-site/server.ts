/**
 * Mini serveur HTTP local pour les tests d'intégration : aucun test ne dépend d'un vrai site.
 *
 * - /sain.html   : page sans défaut ;
 * - /casse.html  : erreur JS, image sans texte alternatif, ressource en 404, lien mort ;
 * - /visuel.html : mise en page qui change avec `setVariant('b')` ;
 * - /lent.html   : charge un script servi avec un délai de `SLOW_MS`.
 */
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import path from 'node:path'

const PAGES_DIR = path.join(import.meta.dirname, 'pages')
export const SLOW_MS = 500

export interface FixtureServer {
  url: string
  setVariant(variant: 'a' | 'b'): void
  close(): Promise<void>
}

export async function startFixtureServer(port: number): Promise<FixtureServer> {
  let variant: 'a' | 'b' = 'a'

  const server = createServer(async (request, response) => {
    const name = path.basename(new URL(request.url ?? '/', 'http://localhost').pathname)
    if (name === 'lent.js') {
      await new Promise((resolve) => setTimeout(resolve, SLOW_MS))
      response.writeHead(200, { 'content-type': 'text/javascript' })
      response.end('// script lent')
      return
    }
    try {
      const html = await readFile(path.join(PAGES_DIR, name), 'utf8')
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      response.end(html.replaceAll('__VARIANT__', variant))
    } catch {
      response.writeHead(404, { 'content-type': 'text/plain' })
      response.end('Introuvable')
    }
  })

  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve))

  return {
    url: `http://127.0.0.1:${port}`,
    setVariant: (next) => {
      variant = next
    },
    close: () => new Promise((resolve) => server.close(() => resolve())),
  }
}
