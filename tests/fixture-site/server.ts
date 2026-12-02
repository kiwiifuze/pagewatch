/**
 * Mini serveur HTTP local pour les tests d'intégration : aucun test ne dépend d'un vrai site.
 *
 * - /sain.html   : page sans défaut ;
 * - /casse.html  : erreur JS, image sans texte alternatif, ressource en 404 ;
 * - /visuel.html : mise en page qui change avec `setVariant('b')`.
 */
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import path from 'node:path'

const PAGES_DIR = path.join(import.meta.dirname, 'pages')

export interface FixtureServer {
  url: string
  setVariant(variant: 'a' | 'b'): void
  close(): Promise<void>
}

export async function startFixtureServer(port: number): Promise<FixtureServer> {
  let variant: 'a' | 'b' = 'a'

  const server = createServer(async (request, response) => {
    const name = path.basename(new URL(request.url ?? '/', 'http://localhost').pathname)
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
