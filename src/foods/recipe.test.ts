import { describe, expect, it } from 'vitest'
import { safeUrl, sanitizeRecipe } from './recipe'

describe('sanitizeRecipe', () => {
  it('keeps only the fields of each kind', () => {
    expect(
      sanitizeRecipe({ kind: 'book', title: 'ספר הבית', page: '12', url: 'https://x.y' }),
    ).toEqual({
      kind: 'book',
      title: 'ספר הבית',
      page: '12',
    })
    expect(sanitizeRecipe({ kind: 'link', url: 'https://x.y/r', title: 'x' })).toEqual({
      kind: 'link',
      url: 'https://x.y/r',
    })
  })

  it('needs something beyond the kind', () => {
    expect(sanitizeRecipe({ kind: 'book' })).toBeUndefined()
    expect(sanitizeRecipe({ kind: 'link', url: 'javascript:alert(1)' })).toBeUndefined()
    expect(sanitizeRecipe({ kind: 'magic', note: 'x' })).toBeUndefined()
  })

  it('accepts only web links', () => {
    expect(safeUrl('https://example.com')).toBe('https://example.com/')
    expect(safeUrl('ftp://example.com')).toBeUndefined()
    expect(safeUrl('not a url')).toBeUndefined()
  })
})
