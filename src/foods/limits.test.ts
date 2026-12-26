import { describe, expect, it } from 'vitest'
import { allowedOn, cleanDays, cleanPrepMeals, daysLabel, isNoOven, preparedFor } from './limits'

// 2026-12-18 הוא יום שישי
describe('allowed days (v2.20.0)', () => {
  it('allows every day when there is no limit, and only the marked days when there is', () => {
    expect(allowedOn({}, '2026-12-16')).toBe(true)
    expect(allowedOn({ allowedDays: [5, 6] }, '2026-12-18')).toBe(true)
    expect(allowedOn({ allowedDays: [5, 6] }, '2026-12-19')).toBe(true)
    expect(allowedOn({ allowedDays: [5, 6] }, '2026-12-20')).toBe(false)
  })

  it('cleans the days, and treats none or all of them as no limit', () => {
    expect(cleanDays([6, 5, 5, 9, 'x'])).toEqual([5, 6])
    expect(cleanDays([])).toBeUndefined()
    expect(cleanDays([0, 1, 2, 3, 4, 5, 6])).toBeUndefined()
    expect(cleanDays('friday')).toBeUndefined()
  })

  it('names the days', () => {
    expect(daysLabel({ allowedDays: [5, 6] })).toBe('רק בימים: שישי, שבת')
    expect(daysLabel({})).toBeUndefined()
  })
})

describe('isNoOven (v2.20.0)', () => {
  it('follows the board, and the meal itself wins', () => {
    const settings = { noOvenMeals: ['dinner' as const] }
    expect(isNoOven(settings, 'dinner')).toBe(true)
    expect(isNoOven(settings, 'lunch')).toBe(false)
    expect(isNoOven(settings, 'dinner', { noOven: false })).toBe(false)
    expect(isNoOven(settings, 'lunch', { noOven: true })).toBe(true)
    expect(isNoOven({}, 'lunch', {})).toBe(false)
  })
})

describe('meals a dish is prepared for (v2.20.0)', () => {
  it('is every meal without a limit, and only the marked ones with it', () => {
    expect(preparedFor({}, 'lunch')).toBe(true)
    expect(preparedFor({ prepMeals: ['dinner'] }, 'dinner')).toBe(true)
    expect(preparedFor({ prepMeals: ['dinner'] }, 'lunch')).toBe(false)
  })

  it('keeps only meals the dish fits, and treats none or all of them as no limit', () => {
    expect(cleanPrepMeals(['dinner', 'breakfast'], ['lunch', 'dinner'])).toEqual(['dinner'])
    expect(cleanPrepMeals(['breakfast'], ['lunch', 'dinner'])).toBeUndefined()
    expect(cleanPrepMeals(['lunch', 'dinner'], ['lunch', 'dinner'])).toBeUndefined()
    expect(cleanPrepMeals('dinner', ['lunch', 'dinner'])).toBeUndefined()
  })
})
