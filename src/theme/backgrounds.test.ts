import { describe, expect, it } from 'vitest'
import {
  AUTO_BACKGROUND,
  backgroundFiles,
  normalizeBackground,
  NO_BACKGROUND,
  resolveBackground,
} from './backgrounds'

describe('normalizeBackground', () => {
  it('follows the style when nothing was chosen', () => {
    expect(normalizeBackground(undefined)).toBe(AUTO_BACKGROUND)
    expect(normalizeBackground(AUTO_BACKGROUND)).toBe(AUTO_BACKGROUND)
  })
  it('keeps a known background and "none"', () => {
    expect(normalizeBackground('vegetables')).toBe('vegetables')
    expect(normalizeBackground(NO_BACKGROUND)).toBe(NO_BACKGROUND)
  })
  it('treats an unknown background as none', () => {
    expect(normalizeBackground('gone')).toBe(NO_BACKGROUND)
    expect(normalizeBackground(3)).toBe(NO_BACKGROUND)
  })
})

describe('backgroundFiles', () => {
  it('uses each variant when all exist', () => {
    const files = backgroundFiles({
      id: 'x',
      variants: ['portrait-light', 'portrait-dark', 'landscape-light', 'landscape-dark'],
    })
    expect(files['landscape-dark']).toBe('landscape-dark')
  })
  it('falls back to the same orientation, then to any variant', () => {
    const files = backgroundFiles({ id: 'x', variants: ['portrait-light', 'landscape-light'] })
    expect(files['portrait-dark']).toBe('portrait-light')
    expect(files['landscape-dark']).toBe('landscape-light')
    const single = backgroundFiles({ id: 'y', variants: ['landscape-dark'] })
    expect(single['portrait-light']).toBe('landscape-dark')
  })
})

describe('resolveBackground', () => {
  it('turns "by style" into the background the style recommends', () => {
    expect(resolveBackground(AUTO_BACKGROUND, 'vegetables')).toBe('vegetables')
    expect(resolveBackground(AUTO_BACKGROUND, NO_BACKGROUND)).toBe(NO_BACKGROUND)
    expect(resolveBackground('dogs', NO_BACKGROUND)).toBe('dogs')
  })
})
