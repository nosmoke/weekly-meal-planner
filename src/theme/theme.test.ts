import { describe, expect, it } from 'vitest'
import { isThemePreference, normalizeTheme, resolveTheme } from './theme'

describe('resolveTheme', () => {
  it('follows the style when the choice is "by style" (v2.1.0)', () => {
    expect(resolveTheme('style', 'pop')).toBe('light')
    expect(resolveTheme('style', 'pastel')).toBe('light')
    expect(resolveTheme('style', 'night')).toBe('dark')
    expect(resolveTheme('style', 'classic')).toBe('dark')
  })

  it('keeps an explicit choice in every style', () => {
    expect(resolveTheme('light', 'night')).toBe('light')
    expect(resolveTheme('dark', 'pop')).toBe('dark')
  })
})

describe('isThemePreference', () => {
  it('accepts only known values', () => {
    expect(isThemePreference('dark')).toBe(true)
    expect(isThemePreference('style')).toBe(true)
    expect(isThemePreference('blue')).toBe(false)
    expect(isThemePreference(null)).toBe(false)
  })
})

describe('normalizeTheme', () => {
  it('reads the old "by device" value as "by style"', () => {
    expect(normalizeTheme('system')).toBe('style')
    expect(normalizeTheme(undefined)).toBe('style')
    expect(normalizeTheme('light')).toBe('light')
  })
})
