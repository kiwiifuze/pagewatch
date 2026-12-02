import { describe, expect, it } from 'vitest'
import { sameSiteLinks } from '../src/links.ts'

const PAGE = 'https://mon-site.fr/blog/'

describe('sameSiteLinks', () => {
  it('garde les liens vers les domaines autorisés, résolus et dédoublonnés', () => {
    const links = sameSiteLinks(
      ['/a', 'article', 'https://mon-site.fr/a#titre', 'https://docs.mon-site.fr/'],
      PAGE,
      ['mon-site.fr', 'docs.mon-site.fr'],
      [],
    )
    expect(links).toEqual([
      'https://mon-site.fr/a',
      'https://mon-site.fr/blog/article',
      'https://docs.mon-site.fr/',
    ])
  })

  it('ignore les sites tiers, les autres protocoles, la page courante et les motifs exclus', () => {
    const links = sameSiteLinks(
      [
        'https://autre-site.com/',
        'mailto:moi@mon-site.fr',
        'javascript:void(0)',
        '#haut',
        PAGE,
        '/deconnexion',
        '/garde',
      ],
      PAGE,
      ['mon-site.fr'],
      ['/deconnexion'],
    )
    expect(links).toEqual(['https://mon-site.fr/garde'])
  })
})
