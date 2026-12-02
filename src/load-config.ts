/**
 * Charge le fichier de config une seule fois (partagé par playwright.config.ts et la spec).
 * Par défaut `pagewatch.config.ts` à la racine ; la variable PAGEWATCH_CONFIG permet d'en
 * désigner un autre (utilisé par les tests d'intégration).
 */
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import type { ResolvedConfig } from './config.ts'

export const configFile = path.resolve(process.env.PAGEWATCH_CONFIG ?? 'pagewatch.config.ts')
export const configDir = path.dirname(configFile)

const loaded = (await import(pathToFileURL(configFile).href)) as { default: ResolvedConfig }
export const config = loaded.default
