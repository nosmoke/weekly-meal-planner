import { describe, expect, it } from 'vitest'
import { findBackground, NO_BACKGROUND } from './backgrounds'
import { isStylePreference, RECOMMENDED_BACKGROUND, STYLES } from './styles'

describe('styles', () => {
  it('knows only the four styles', () => {
    for (const s of STYLES) expect(isStylePreference(s)).toBe(true)
    expect(isStylePreference('retro')).toBe(false)
    expect(isStylePreference(undefined)).toBe(false)
  })

  it('recommends a background that exists, or none', () => {
    for (const s of STYLES) {
      const bg = RECOMMENDED_BACKGROUND[s]
      expect(bg === NO_BACKGROUND || findBackground(bg) !== undefined).toBe(true)
    }
  })
})
