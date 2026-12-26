import { describe, expect, it } from 'vitest'
import type { FoodWithId } from '../data/foods'
import type { Day } from '../data/types'
import {
  defaultFocusDate,
  keepTimes,
  mealCount,
  planWeekCopy,
  suggestFoods,
  visibleMealTypes,
  weekProgress,
  withCurrentFood,
} from './meals'

const food = (id: string, name: string, extra: Partial<FoodWithId> = {}) =>
  ({ id, name, categories: ['protein'], mealTypes: ['dinner'], ...extra }) as FoodWithId

describe('visibleMealTypes', () => {
  it('hides snacks unless enabled', () => {
    expect(visibleMealTypes({ snacksEnabled: false })).toEqual(['breakfast', 'lunch', 'dinner'])
    expect(visibleMealTypes({ snacksEnabled: true })).toHaveLength(5)
  })

  it('shows the chosen meals, in the order of the day', () => {
    expect(
      visibleMealTypes({ snacksEnabled: false, shownMeals: ['dinner', 'afternoonSnack'] }),
    ).toEqual(['afternoonSnack', 'dinner'])
    expect(visibleMealTypes({ snacksEnabled: true, shownMeals: ['lunch'] })).toEqual(['lunch'])
  })

  it('falls back to snacksEnabled when nothing valid was chosen', () => {
    expect(visibleMealTypes({ snacksEnabled: false, shownMeals: [] })).toEqual([
      'breakfast',
      'lunch',
      'dinner',
    ])
  })
})

describe('suggestFoods', () => {
  const foods = [
    food('1', 'עוף'),
    food('2', 'ביצה', { mealTypes: ['breakfast'] }),
    food('3', 'דג', { favorite: true }),
    food('4', 'קציצות', { archived: true }),
  ]

  it('puts foods for this meal and favorites first, and hides archived', () => {
    expect(suggestFoods(foods, 'dinner', '').map((f) => f.id)).toEqual(['3', '1', '2'])
  })

  it('filters by search and exclusions', () => {
    expect(suggestFoods(foods, 'dinner', 'בי').map((f) => f.id)).toEqual(['2'])
    expect(suggestFoods(foods, 'dinner', '', ['3']).map((f) => f.id)).toEqual(['1', '2'])
  })
})

describe('planWeekCopy', () => {
  it('maps each day to the same weekday and clears days without meals', () => {
    const lunch = { items: [], diners: 2, source: 'manual' as const }
    const days = { '2026-12-07': { meals: { lunch } } as unknown as Day }
    const copies = planWeekCopy('2026-12-06', '2026-12-13', days)
    expect(copies).toHaveLength(7)
    expect(copies[0]).toEqual({ meals: {}, to: '2026-12-13' })
    expect(copies[1]).toEqual({ meals: { lunch }, to: '2026-12-14' })
  })
})

describe('withCurrentFood', () => {
  it('uses the current catalog name and keeps the stored copy otherwise', () => {
    const foods = [food('1', 'חזה עוף בגריל', { categories: ['protein'] })]
    const items = withCurrentFood(
      [
        { foodId: '1', name: 'חזה עוף', categories: ['other'], servings: 2 },
        { foodId: 'gone', name: 'מאכל שנמחק', categories: ['vegetable'] },
        { name: 'סלט של אמא', categories: ['other'] },
      ],
      foods,
    )
    expect(items).toEqual([
      { foodId: '1', name: 'חזה עוף בגריל', categories: ['protein'], servings: 2 },
      { foodId: 'gone', name: 'מאכל שנמחק', categories: ['vegetable'] },
      { name: 'סלט של אמא', categories: ['other'] },
    ])
  })
})

describe('mealCount', () => {
  it('counts planned meals across days', () => {
    const entry = { items: [], diners: 2, source: 'manual' as const }
    expect(
      mealCount([
        { to: '2026-12-06', meals: { breakfast: entry, dinner: entry } },
        { to: '2026-12-07', meals: { lunch: entry } },
      ]),
    ).toBe(3)
    expect(mealCount([])).toBe(0)
  })
})

describe('weekProgress', () => {
  it('counts planned meals, and leaves out the ones marked as not relevant', () => {
    const days: Record<string, Day> = {
      '2026-12-06': {
        date: '2026-12-06',
        meals: {
          lunch: { items: [{ name: 'פסטה', categories: ['carb'] }], diners: 2, source: 'manual' },
          dinner: { items: [], diners: 2, source: 'manual', skipped: true },
          breakfast: { items: [], diners: 2, source: 'manual', note: 'בחוץ' },
        },
      } as unknown as Day,
      '2026-12-07': {
        date: '2026-12-07',
        meals: { lunch: { items: [], diners: 2, source: 'manual' } },
      } as unknown as Day,
    }
    expect(
      weekProgress(days, ['2026-12-06', '2026-12-07'], ['breakfast', 'lunch', 'dinner']),
    ).toEqual({ planned: 2, total: 5 })
  })
})

describe('defaultFocusDate', () => {
  it('starts from today when it is in the week, otherwise from the first day', () => {
    const dates = ['2026-12-06', '2026-12-07', '2026-12-08']
    expect(defaultFocusDate(dates, '2026-12-07')).toBe('2026-12-07')
    expect(defaultFocusDate(dates, '2026-12-20')).toBe('2026-12-06')
  })
})

describe('keepTimes (v2.22.0)', () => {
  it('copies the meals without their time, and keeps the time of the target', () => {
    const meal = { items: [], diners: 4, source: 'manual' as const, cook: 'any' }
    expect(
      keepTimes(
        { lunch: { ...meal, time: 'little' }, dinner: { ...meal, time: 'little' } },
        { breakfast: { ...meal, time: 'lots' }, dinner: { ...meal, diners: 1, time: 'normal' } },
      ),
    ).toEqual({
      breakfast: { items: [], diners: 4, source: 'manual', time: 'lots' },
      lunch: meal,
      dinner: { ...meal, time: 'normal' },
    })
    expect(keepTimes({ lunch: meal })).toEqual({ lunch: meal })
  })
})
