import { describe, expect, it } from 'vitest'
import type { FoodWithId } from '../data/foods'
import type { Day } from '../data/types'
import { mealCount, planWeekCopy, suggestFoods, visibleMealTypes, withCurrentFood } from './meals'

const food = (id: string, name: string, extra: Partial<FoodWithId> = {}) =>
  ({ id, name, categories: ['protein'], mealTypes: ['dinner'], ...extra }) as FoodWithId

describe('visibleMealTypes', () => {
  it('hides snacks unless enabled', () => {
    expect(visibleMealTypes({ snacksEnabled: false })).toEqual(['breakfast', 'lunch', 'dinner'])
    expect(visibleMealTypes({ snacksEnabled: true })).toHaveLength(5)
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
