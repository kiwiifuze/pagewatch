import { describe, expect, it } from 'vitest'
import { DEFAULT_VIEWPORTS, defineConfig, isIgnored, type ConfigInput } from '../src/config.ts'

const base: ConfigInput = {
  allowedHosts: ['exemple.fr'],
  pages: [{ name: 'accueil', url: 'https://exemple.fr/' }],
}

describe('defineConfig', () => {
  it('applique les valeurs par défaut', () => {
    const config = defineConfig(base)
    expect(config.viewports).toEqual(DEFAULT_VIEWPORTS)
    expect(config.baselineDir).toBe('baselines')
    expect(config.pages[0]).toEqual({
      name: 'accueil',
      url: 'https://exemple.fr/',
      mask: [],
      ignoreConsole: [],
      maxDiffPixelRatio: 0.01,
      failOn: ['critical', 'serious'],
      checkLinks: true,
      ignoreLinks: [],
    })
  })

  it('gère liens et temps de chargement, globalement et par page', () => {
    const config = defineConfig({
      ...base,
      links: { check: false },
      performance: { maxLoadMs: 3000 },
      pages: [
        { name: 'a', url: 'https://exemple.fr/a' },
        { name: 'b', url: 'https://exemple.fr/b', checkLinks: true, maxLoadMs: 1000 },
      ],
    })
    expect(config.pages[0]).toMatchObject({ checkLinks: false, maxLoadMs: 3000 })
    expect(config.pages[1]).toMatchObject({ checkLinks: true, maxLoadMs: 1000 })
    expect(() => defineConfig({ ...base, performance: { maxLoadMs: 0 } })).toThrow(/chargement/)
  })

  it('laisse une page surcharger les réglages globaux', () => {
    const config = defineConfig({
      ...base,
      visual: { maxDiffPixelRatio: 0.05 },
      a11y: { failOn: ['critical'] },
      pages: [
        { name: 'a', url: 'https://exemple.fr/a' },
        { name: 'b', url: 'https://exemple.fr/b', maxDiffPixelRatio: 0, failOn: ['minor'] },
      ],
    })
    expect(config.pages[0]).toMatchObject({ maxDiffPixelRatio: 0.05, failOn: ['critical'] })
    expect(config.pages[1]).toMatchObject({ maxDiffPixelRatio: 0, failOn: ['minor'] })
  })

  it('refuse un domaine qui n’est pas dans allowedHosts', () => {
    expect(() =>
      defineConfig({ ...base, pages: [{ name: 'x', url: 'https://autre-site.com/' }] }),
    ).toThrow(/allowedHosts/)
  })

  it('refuse le HTTP en clair, sauf en local', () => {
    expect(() =>
      defineConfig({ ...base, pages: [{ name: 'x', url: 'http://exemple.fr/' }] }),
    ).toThrow(/HTTPS/)
    expect(() =>
      defineConfig({
        allowedHosts: ['localhost'],
        pages: [{ name: 'x', url: 'http://localhost:3000/' }],
      }),
    ).not.toThrow()
  })

  it('refuse un nom de page invalide ou en double', () => {
    expect(() =>
      defineConfig({ ...base, pages: [{ name: 'Accueil !', url: 'https://exemple.fr/' }] }),
    ).toThrow(/invalide/)
    expect(() =>
      defineConfig({
        ...base,
        pages: [
          { name: 'a', url: 'https://exemple.fr/1' },
          { name: 'a', url: 'https://exemple.fr/2' },
        ],
      }),
    ).toThrow(/double/)
  })

  it('refuse une config vide ou un seuil hors bornes', () => {
    expect(() => defineConfig({ ...base, allowedHosts: [] })).toThrow(/allowedHosts/)
    expect(() => defineConfig({ ...base, pages: [] })).toThrow(/pages/)
    expect(() => defineConfig({ ...base, viewports: {} })).toThrow(/viewports/)
    expect(() => defineConfig({ ...base, visual: { maxDiffPixelRatio: 2 } })).toThrow(/seuil/)
  })
})

describe('isIgnored', () => {
  it('accepte sous-chaînes et expressions régulières', () => {
    expect(isIgnored('HTTP 404 : GET /favicon.ico', ['favicon.ico'])).toBe(true)
    expect(isIgnored('Console : quota dépassé', [/quota/i])).toBe(true)
    expect(isIgnored('Erreur JS : boom', ['favicon', /quota/])).toBe(false)
  })
})
