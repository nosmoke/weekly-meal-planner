import { describe, expect, it } from 'vitest'
import { parseHash, routeHref } from './useHashRoute'

describe('parseHash', () => {
  it('maps known hashes to routes', () => {
    expect(parseHash('')).toBe('home')
    expect(parseHash('#/')).toBe('home')
    expect(parseHash('#/settings')).toBe('settings')
    expect(parseHash('#/planners')).toBe('planners')
  })

  it('falls back to home', () => {
    expect(parseHash('#/nope')).toBe('home')
  })

  it('round-trips with routeHref', () => {
    for (const route of ['home', 'foods', 'planners', 'settings'] as const) {
      expect(parseHash(routeHref(route))).toBe(route)
    }
  })
})
