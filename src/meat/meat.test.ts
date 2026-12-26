import { describe, expect, it } from 'vitest'
import type { FoodWithId } from '../data/foods'
import type { Day, FoodRequestWithId } from '../data/types'
import { recommendMany, recommendMeal, seededRng } from '../recommend/recommend'
import { placeRequests } from '../requests/requests'
import { searchFoods } from '../search/foodSearch'
import { isAvailable, meatFoods, unavailableInMenu } from './meat'

const food = (id: string, extra: Partial<FoodWithId> = {}) =>
  ({ id, name: id, categories: ['protein'], mealTypes: ['lunch'], ...extra }) as FoodWithId

const beef = food('beef', { meat: true })
const chicken = food('chicken', { meat: true })
const tofu = food('tofu')
const foods = [beef, chicken, tofu]
const date = '2026-12-27'

const pick = (
  availableMeat: ReadonlySet<string> | null,
  extra: Partial<Parameters<typeof recommendMeal>[0]> = {},
) =>
  new Set(
    Array.from({ length: 30 }, (_, seed) =>
      recommendMeal({
        foods,
        mealType: 'lunch',
        date,
        template: [{ categories: ['protein'] }],
        usage: new Map(),
        rng: seededRng(seed),
        availableMeat,
        ...extra,
      }).map((i) => i.foodId),
    ).flat(),
  )

describe('available meat (v2.21.0)', () => {
  it('treats all meat as available until a choice is made, and never limits other foods', () => {
    expect(foods.every((f) => isAvailable(f, null))).toBe(true)
    expect(isAvailable(beef, new Set())).toBe(false)
    expect(isAvailable(beef, new Set(['beef']))).toBe(true)
    expect(isAvailable(tofu, new Set())).toBe(true)
    expect(meatFoods([...foods, food('old', { meat: true, archived: true })])).toEqual([
      beef,
      chicken,
    ])
  })

  it('recommends only available meat', () => {
    expect(pick(null)).toEqual(new Set(['beef', 'chicken', 'tofu']))
    expect(pick(new Set(['beef']))).toEqual(new Set(['beef', 'tofu']))
    expect(pick(new Set())).toEqual(new Set(['tofu']))
  })

  it('leaves a meat slot empty when no meat is available', () => {
    const template = [{ categories: ['protein' as const], protein: 'meat' as const }]
    expect(pick(new Set(), { template })).toEqual(new Set())
    expect(pick(new Set(['chicken']), { template })).toEqual(new Set(['chicken']))
  })

  it('still uses leftovers of meat that is no longer available', () => {
    const leftovers = [
      {
        foodId: 'beef',
        name: 'beef',
        categories: ['protein' as const],
        from: '2026-12-26',
        servings: 2,
      },
    ]
    expect(pick(new Set(), { leftovers })).toEqual(new Set(['beef']))
  })

  it('applies to a whole week, and explains a request that did not go in', () => {
    const targets = [date, '2026-12-28'].map((d) => ({ date: d, mealType: 'lunch' as const }))
    const requests = ['beef', 'chicken'].map(
      (foodId) => ({ id: foodId, foodId, week: date, requestedBy: 'u' }) as FoodRequestWithId,
    )
    const placement = placeRequests(targets, requests, foods, {
      rng: seededRng(1),
      availableMeat: new Set(['chicken']),
    })
    expect(placement.unplaced).toEqual([{ request: requests[0], reason: 'meat' }])
    expect([...placement.placed.values()].flat()).toEqual([requests[1]])
    const plan = recommendMany(targets, {
      foods: [beef, chicken],
      usage: new Map(),
      rng: seededRng(1),
      templates: { lunch: [{ categories: ['protein'] }] },
      availableMeat: new Set(['chicken']),
    })
    expect([...plan.values()].flat().map((i) => i.foodId)).toEqual(['chicken', 'chicken'])
  })

  it('offers unavailable meat only when it is searched for', () => {
    const base = {
      foods: [food('עוף צלוי', { meat: true }), food('עוף מן הצומח')],
      mealType: 'lunch' as const,
      excludeIds: [],
      needed: [],
      date,
      suits: (f: FoodWithId) => isAvailable(f, new Set()),
    }
    expect(searchFoods({ ...base, search: '' }).map((s) => s.food.id)).toEqual(['עוף מן הצומח'])
    expect(searchFoods({ ...base, search: 'עוף' }).map((s) => s.food.id)).toEqual([
      'עוף מן הצומח',
      'עוף צלוי',
    ])
  })

  it('lists unavailable meat that is already in the menu, without leftovers', () => {
    const item = (id: string, leftoverFrom?: string) => ({
      foodId: id,
      name: id,
      categories: ['protein' as const],
      ...(leftoverFrom ? { leftoverFrom } : {}),
    })
    const day = {
      date,
      meals: {
        lunch: { items: [item('beef'), item('tofu')], diners: 2, source: 'manual' },
        dinner: { items: [item('chicken', '2026-12-26')], diners: 2, source: 'manual' },
      },
    } as unknown as Day
    const days = { [date]: day }
    expect(unavailableInMenu(days, [date], foods, new Set())).toEqual([beef])
    expect(unavailableInMenu(days, [date], foods, null)).toEqual([])
  })
})
