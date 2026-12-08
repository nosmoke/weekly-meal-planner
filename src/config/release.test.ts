import { describe, expect, it } from 'vitest'
import { releaseUrl } from './release'

describe('releaseUrl', () => {
  it('links to the tag of a released version', () => {
    expect(releaseUrl('0.1.0')).toBe(
      'https://github.com/nosmoke/weekly-meal-planner/releases/tag/v0.1.0',
    )
  })

  it('links to the releases list in development', () => {
    expect(releaseUrl('dev')).toBe('https://github.com/nosmoke/weekly-meal-planner/releases')
  })
})
