import { describe, expect, it } from 'vitest'
import { bustedUrl, cleanUrl, isUpdateAvailable } from './update'

describe('isUpdateAvailable (v2.2.0)', () => {
  it('is true only for a different, valid version', () => {
    expect(isUpdateAvailable({ version: '2.2.0' }, '2.1.0')).toBe(true)
    expect(isUpdateAvailable({ version: '2.1.0' }, '2.1.0')).toBe(false)
    expect(isUpdateAvailable({ version: '2.2.0' }, 'dev')).toBe(true)
  })

  it('ignores a missing or broken file', () => {
    expect(isUpdateAvailable(undefined, '2.1.0')).toBe(false)
    expect(isUpdateAvailable('<html>', '2.1.0')).toBe(false)
    expect(isUpdateAvailable({ version: '' }, '2.1.0')).toBe(false)
    expect(isUpdateAvailable({ version: 'latest' }, '2.1.0')).toBe(false)
  })
})

describe('update URLs', () => {
  const base = 'https://example.com/weekly-meal-planner/'

  it('adds a cache-busting parameter and keeps the screen', () => {
    expect(bustedUrl(`${base}#/foods`, 123)).toBe(`${base}?updated=123#/foods`)
  })

  it('removes it after the reload', () => {
    expect(cleanUrl(`${base}?updated=123#/foods`)).toBe(`${base}#/foods`)
    expect(cleanUrl(`${base}#/foods`)).toBeUndefined()
  })
})
