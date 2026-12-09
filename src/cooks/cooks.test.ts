import { describe, expect, it } from 'vitest'
import { canCook, cookFor, cookOptions, dayCook } from './cooks'

describe('cooks', () => {
  const settings = { dayCooks: { '2': 'dana', '5': '' } }

  it('finds the cook of the weekday', () => {
    expect(dayCook(settings, 2)).toBe('dana')
    expect(dayCook(settings, 5)).toBeUndefined()
    expect(dayCook({}, 2)).toBeUndefined()
  })

  it('prefers the cook chosen for the meal over the weekday', () => {
    // 2026-12-08 הוא יום שלישי (2)
    expect(cookFor('2026-12-08', undefined, settings)).toBe('dana')
    expect(cookFor('2026-12-08', { cook: 'yossi' }, settings)).toBe('yossi')
    expect(cookFor('2026-12-09', undefined, settings)).toBeUndefined()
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
