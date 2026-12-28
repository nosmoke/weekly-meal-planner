import { describe, expect, it } from 'vitest'
import type { FoodWithId } from '../data/foods'
import type { Day, Food, FoodRequestWithId } from '../data/types'
import { eatenIn } from '../foods/sameDay'
import { recommendMany, seededRng, targetKey, type PlanTarget } from '../recommend/recommend'
import { fulfilledAt, placeRequests, requestedFoodIds, requestsOfWeek } from './requests'

function food(id: string, extra: Partial<Food> = {}): FoodWithId {
  return {
    id,
    name: id,
    categories: ['protein'],
    mealTypes: ['lunch', 'dinner'],
    ...extra,
  } as FoodWithId
}

function req(id: string, foodId: string, extra: Partial<FoodRequestWithId> = {}) {
  return { id, foodId, week: '2026-12-13', requestedBy: 'u1', ...extra } as FoodRequestWithId
}

const WEEK = [
  '2026-12-13',
  '2026-12-14',
  '2026-12-15',
  '2026-12-16',
  '2026-12-17',
  '2026-12-18',
  '2026-12-19',
]
const TARGETS: PlanTarget[] = WEEK.flatMap((date) => [
  { date, mealType: 'lunch' as const },
  { date, mealType: 'dinner' as const },
])
const FOODS = [
  food('fish'),
  food('chicken'),
  food('rice', { categories: ['carb'] }),
  food('salad', { categories: ['vegetable'] }),
  food('omelette', { categories: ['protein'], mealTypes: ['breakfast'] }),
]

describe('requestsOfWeek', () => {
  it('keeps requests whose day, or week when no day, is in the week', () => {
    const all = [
      req('a', 'fish'),
      req('b', 'fish', { week: '2026-12-06' }),
      req('c', 'fish', { week: '2026-12-06', date: '2026-12-14' }),
      // נוצרה כשהשבוע התחיל ביום שני: שייכת לשבוע שבו נמצא אותו יום
      req('d', 'fish', { week: '2026-12-14' }),
      req('e', 'fish', { week: '2026-12-20' }),
    ]
    expect(requestsOfWeek(all, WEEK).map((r) => r.id)).toEqual(['a', 'c', 'd'])
  })
})

describe('fulfilledAt', () => {
  const days: Record<string, Day> = {
    '2026-12-14': {
      date: '2026-12-14',
      meals: {
        dinner: {
          items: [{ foodId: 'fish', name: 'fish', categories: ['protein'] }],
          diners: 2,
          source: 'manual',
        },
        lunch: {
          items: [
            { foodId: 'rice', name: 'rice', categories: ['carb'], leftoverFrom: '2026-12-13' },
          ],
          diners: 2,
          source: 'manual',
        },
      },
    } as Day,
    '2026-12-16': {
      date: '2026-12-16',
      meals: {
        lunch: {
          items: [{ foodId: 'fish', name: 'fish', categories: ['protein'] }],
          diners: 2,
          source: 'manual',
        },
      },
    } as Day,
  }

  it('finds the meal in the week, preferring the requested one', () => {
    expect(fulfilledAt(req('a', 'fish'), days, WEEK)).toEqual({
      date: '2026-12-14',
      mealType: 'dinner',
    })
    expect(fulfilledAt(req('a', 'fish', { date: '2026-12-16' }), days, WEEK)).toEqual({
      date: '2026-12-16',
      mealType: 'lunch',
    })
  })

  it('does not count leftovers', () => {
    expect(fulfilledAt(req('a', 'rice'), days, WEEK)).toBeUndefined()
  })
})

describe('placeRequests', () => {
  const rng = seededRng(7)

  it('places a request in the requested day and meal', () => {
    const p = placeRequests(
      TARGETS,
      [req('a', 'fish', { date: '2026-12-15', mealType: 'dinner' })],
      FOODS,
      { rng },
    )
    expect([...p.placed.keys()]).toEqual(['2026-12-15:dinner'])
    expect(p.unplaced).toEqual([])
  })

  it('places a request without a meal only in meals the food fits', () => {
    const p = placeRequests(TARGETS, [req('a', 'omelette')], FOODS, { rng })
    expect(p.unplaced).toEqual([{ request: req('a', 'omelette'), reason: 'noMeal' }])
  })

  it('spreads requests over different days', () => {
    const requests = ['fish', 'chicken', 'rice', 'salad'].map((f, i) => req(String(i), f))
    const p = placeRequests(TARGETS, requests, FOODS, { rng })
    const dates = [...p.placed.keys()].map((k) => k.split(':')[0])
    expect(new Set(dates).size).toBe(4)
  })

  it('places two requests for the same food once', () => {
    const p = placeRequests(
      TARGETS,
      [req('a', 'fish'), req('b', 'fish', { requestedBy: 'u2' })],
      FOODS,
      { rng },
    )
    expect(p.placed.size).toBe(1)
    expect([...p.placed.values()][0].map((r) => r.id).sort()).toEqual(['a', 'b'])
  })

  it('explains why a request was not placed', () => {
    const p = placeRequests(
      [{ date: '2026-12-15', mealType: 'dinner' }],
      [req('gone', 'nothing'), req('day', 'fish', { date: '2026-12-16' }), req('cook', 'chicken')],
      [...FOODS.filter((f) => f.id !== 'chicken'), food('chicken', { cooks: ['dana'] })],
      { rng, cookFor: () => 'guy' },
    )
    expect(Object.fromEntries(p.unplaced.map((u) => [u.request.id, u.reason]))).toEqual({
      gone: 'missing',
      day: 'noMeal',
      cook: 'cook',
    })
  })
})

describe('recommendMany with requests', () => {
  it('puts the requested food in its meal and fills the rest of the template', () => {
    const targets: PlanTarget[] = [{ date: '2026-12-15', mealType: 'dinner' }]
    const placement = placeRequests(targets, [req('a', 'fish')], FOODS, { rng: seededRng(1) })
    const plan = recommendMany(targets, {
      foods: FOODS,
      usage: new Map(),
      rng: seededRng(1),
      templates: undefined,
      diners: 2,
      requestedFor: (t) => requestedFoodIds(placement, t),
    })
    const items = plan.get(targetKey(targets[0]))!
    expect(items[0]).toMatchObject({ foodId: 'fish', servings: 2 })
    // הדג מכסה את משבצת החלבון: אין עוד חלבון, ויש פחמימה וירק
    expect(items.map((i) => i.categories[0]).sort()).toEqual(['carb', 'protein', 'vegetable'])
  })
})

describe('requests with day and oven limits (v2.20.0)', () => {
  const oven = { prep: { oven: { tempC: 180, minutes: 40 } } }
  const place = (request: FoodRequestWithId, foods: FoodWithId[], seed = 1) =>
    placeRequests(TARGETS, [request], foods, {
      rng: seededRng(seed),
      noOvenFor: (t) => t.mealType === 'dinner',
    })

  it('places a dish only on its days, and an oven dish only where there is an oven', () => {
    const foods = [food('roast', { ...oven, allowedDays: [5, 6] })]
    for (let seed = 1; seed <= 20; seed++) {
      const [key] = [...place(req('a', 'roast'), foods, seed).placed.keys()]
      expect(['2026-12-18:lunch', '2026-12-19:lunch']).toContain(key)
    }
  })

  it('says why a request did not fit', () => {
    const foods = [food('roast', { ...oven, allowedDays: [5, 6] })]
    const reason = (r: FoodRequestWithId) => place(r, foods).unplaced.map((u) => u.reason)
    expect(reason(req('a', 'roast', { date: '2026-12-15' }))).toEqual(['day'])
    expect(reason(req('b', 'roast', { mealType: 'dinner' }))).toEqual(['oven'])
    const salad = [food('salad', { prepMeals: ['dinner'] })]
    expect(place(req('c', 'salad', { mealType: 'lunch' }), salad).unplaced[0].reason).toBe(
      'prepMeal',
    )
    expect([...place(req('d', 'salad'), salad).placed.keys()][0]).toMatch(/:dinner$/)
  })
})

describe('requests for a dish with a weekly maximum (v2.23.0)', () => {
  const limits = [{ name: 'ביצה', max: 2, foods: ['omelette', 'shakshuka'] }]
  const place = (served: string[], ...wanted: [string, string][]) =>
    placeRequests(
      TARGETS,
      wanted.map(([foodId, date], i) => req(`r${i}`, foodId, { date })),
      [food('omelette'), food('shakshuka'), food('egg', { maxPerWeek: 2 })],
      {
        rng: seededRng(1),
        week: {
          served: new Map([
            ['egg', served.map((date) => ({ date, mealType: 'breakfast' as const }))],
          ]),
          weekStartDay: 0,
          limits,
        },
      },
    )

  it('counts the menu and the other requests, and says why the rest did not fit', () => {
    const wanted: [string, string][] = [
      ['egg', '2026-12-15'],
      ['egg', '2026-12-16'],
    ]
    const { placed, unplaced } = place(['2026-12-13'], ...wanted)
    expect(placed.size).toBe(1)
    expect(unplaced.map((u) => [u.request.id, u.reason])).toEqual([['r1', 'weekMax']])
    // מה שהיה בשבוע שעבר לא נספר
    expect(place(['2026-12-12'], ...wanted).unplaced).toEqual([])
  })

  it('counts requests for dishes of a shared limit together', () => {
    const { unplaced } = place(
      [],
      ['omelette', '2026-12-14'],
      ['shakshuka', '2026-12-15'],
      ['omelette', '2026-12-16'],
    )
    expect(unplaced.map((u) => [u.request.id, u.reason])).toEqual([['r2', 'weekMax']])
  })
})

describe('requests for a dish that is already on that day (v2.26.0)', () => {
  const targets = TARGETS.filter((t) => t.date <= '2026-12-14')
  const eaten = eatenIn([
    {
      date: '2026-12-13',
      meals: {
        breakfast: {
          items: [
            { foodId: 'fish', name: 'fish', categories: ['protein'], leftoverFrom: '2026-12-12' },
          ],
        },
      },
    } as unknown as Day,
  ])

  it('moves the request to another day, and says why when there is none', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const options = { rng: seededRng(seed), eaten }
      const p = placeRequests(targets, [req('a', 'fish')], FOODS, options)
      expect([...p.placed.keys()][0]).toMatch(/^2026-12-14/)
    }
    const fixed = [req('a', 'fish', { date: '2026-12-13' })]
    const p = placeRequests(targets, fixed, FOODS, { rng: seededRng(1), eaten })
    expect(p.unplaced.map((u) => u.reason)).toEqual(['sameDay'])
  })

  it('places only one of two requests for different meals of the same day', () => {
    const both = [
      req('a', 'fish', { date: '2026-12-14', mealType: 'lunch' }),
      req('b', 'fish', { date: '2026-12-14', mealType: 'dinner' }),
    ]
    const p = placeRequests(targets, both, FOODS, { rng: seededRng(1) })
    expect([...p.placed.keys()]).toEqual(['2026-12-14:lunch'])
    expect(p.unplaced.map((u) => [u.request.id, u.reason])).toEqual([['b', 'sameDay']])
  })
})

describe('requests next to a day with the same dish (v2.27.0)', () => {
  it('prefers a day that is not adjacent, but does not refuse', () => {
    const eaten = eatenIn([
      {
        date: '2026-12-14',
        meals: { lunch: { items: [{ foodId: 'fish', name: 'fish', categories: ['protein'] }] } },
      } as unknown as Day,
    ])
    const targets = TARGETS.filter(
      (t) => t.date <= '2026-12-16' && targetKey(t) !== '2026-12-14:lunch',
    )
    for (let seed = 1; seed <= 20; seed++) {
      const p = placeRequests(targets, [req('a', 'fish')], FOODS, { rng: seededRng(seed), eaten })
      expect([...p.placed.keys()][0]).toMatch(/^2026-12-16/)
    }
    const next = [req('a', 'fish', { date: '2026-12-15' })]
    const p = placeRequests(targets, next, FOODS, { rng: seededRng(1), eaten })
    expect(p.unplaced).toEqual([])
  })
})
