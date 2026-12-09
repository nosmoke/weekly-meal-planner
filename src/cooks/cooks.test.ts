import { describe, expect, it } from 'vitest'
import { ANY_COOK, canCook, cookFor, cookOptions, defaultCook } from './cooks'

describe('cooks', () => {
  const settings = { mealCooks: { '2': { lunch: 'dana', dinner: 'yossi' }, '5': { lunch: '' } } }

  it('finds the default cook of each meal on each weekday', () => {
    expect(defaultCook(settings, 2, 'lunch')).toBe('dana')
    expect(defaultCook(settings, 2, 'dinner')).toBe('yossi')
    expect(defaultCook(settings, 2, 'breakfast')).toBeUndefined()
    expect(defaultCook(settings, 5, 'lunch')).toBeUndefined()
    expect(defaultCook({}, 2, 'lunch')).toBeUndefined()
  })

  it('prefers the cook chosen for the meal, and "any" clears the default', () => {
    // 2026-12-08 הוא יום שלישי (2)
    expect(cookFor('2026-12-08', 'lunch', undefined, settings)).toBe('dana')
    expect(cookFor('2026-12-08', 'dinner', undefined, settings)).toBe('yossi')
    expect(cookFor('2026-12-08', 'lunch', { cook: 'yossi' }, settings)).toBe('yossi')
    expect(cookFor('2026-12-08', 'lunch', { cook: ANY_COOK }, settings)).toBeUndefined()
    expect(cookFor('2026-12-09', 'lunch', undefined, settings)).toBeUndefined()
  })

  it('treats a food with no cooks as something anyone can make', () => {
    expect(canCook({}, 'dana')).toBe(true)
    expect(canCook({ cooks: [] }, 'dana')).toBe(true)
    expect(canCook({ cooks: ['yossi'] }, 'dana')).toBe(false)
    expect(canCook({ cooks: ['yossi'] }, undefined)).toBe(true)
  })

  it('lists every member by name', () => {
    const options = cookOptions({
      memberIds: ['b', 'a'],
      memberInfo: {
        a: { displayName: 'אבי', email: 'a@x' },
        b: { displayName: 'בתיה', email: 'b@x' },
      },
    })
    expect(options.map((o) => o.name)).toEqual(['אבי', 'בתיה'])
  })
})
