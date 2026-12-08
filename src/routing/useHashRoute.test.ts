import { describe, expect, it } from 'vitest'
import { parseHash, parseJoinHash, routeHref } from './useHashRoute'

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

describe('parseJoinHash', () => {
  it('reads the planner id from a join link', () => {
    expect(parseJoinHash('#/join/abc123XYZ')).toBe('abc123XYZ')
    expect(parseHash('#/join/abc123XYZ')).toBe('join')
  })

  it('rejects anything else', () => {
    expect(parseJoinHash('#/join/')).toBeUndefined()
    expect(parseJoinHash('#/join/a/b')).toBeUndefined()
    expect(parseJoinHash('#/settings')).toBeUndefined()
  })
})
