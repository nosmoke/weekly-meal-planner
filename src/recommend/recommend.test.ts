import { describe, expect, it } from 'vitest'
import type { FoodWithId } from '../data/foods'
import type { Day, Food, MealItem } from '../data/types'
import { eatenIn, eatenNextTo, eatenSameDay } from '../foods/sameDay'
import type { Served } from '../foods/weekLimits'
import {
  DEFAULT_MEAL_TEMPLATES,
  recommendMany,
  recommendMeal,
  scoreFood,
  seededRng,
  targetKey,
  templateFor,
  usageFromDays,
  type RecommendInput,
} from './recommend'

function food(id: string, name: string, extra: Partial<Food> = {}): FoodWithId {
  return {
    id,
    name,
    categories: ['protein'],
    mealTypes: ['lunch', 'dinner'],
    ...extra,
  } as FoodWithId
}

const FOODS: FoodWithId[] = [
  food('chicken', 'עוף', { kosherType: 'meat' }),
  food('beef', 'בקר', { kosherType: 'meat' }),
  food('fish', 'דג', { kosherType: 'parve' }),
  food('rice', 'אורז', { categories: ['carb'] }),
  food('pasta', 'פסטה', { categories: ['carb'] }),
  food('salad', 'סלט', { categories: ['vegetable'] }),
  food('carrot', 'גזר', { categories: ['vegetable'] }),
  food('cucumber', 'מלפפון', { categories: ['vegetable'] }),
  food('cheese', 'גבינה', {
    categories: ['dairy'],
    mealTypes: ['breakfast', 'dinner'],
    kosherType: 'dairy',
  }),
  food('bread', 'לחם', { categories: ['carb'], mealTypes: ['breakfast'] }),
  food('apple', 'תפוח', { categories: ['fruit'], mealTypes: ['breakfast'] }),
  food('old', 'מאורכב', { archived: true }),
]

function input(extra: Partial<RecommendInput> = {}): RecommendInput {
  return {
    foods: FOODS,
    mealType: 'dinner',
    date: '2026-12-08',
    template: DEFAULT_MEAL_TEMPLATES.dinner,
    usage: new Map(),
    rng: seededRng(1),
    ...extra,
  }
}

const ids = (items: MealItem[]) => items.map((i) => i.foodId)

describe('templateFor', () => {
  it('uses the saved template and falls back to the default', () => {
    expect(templateFor(undefined, 'lunch')).toHaveLength(4)
    expect(templateFor({ lunch: [{ categories: ['fruit'] }] }, 'lunch')).toEqual([
      { categories: ['fruit'] },
    ])
    expect(templateFor({ lunch: [] }, 'dinner')).toBe(DEFAULT_MEAL_TEMPLATES.dinner)
  })
})

describe('recommendMeal', () => {
  it('fills every slot with a matching, active food for the meal', () => {
    const items = recommendMeal(input())
    expect(items).toHaveLength(3)
    const [protein, carb, veg] = items
    expect(protein.categories).toContain('protein')
    expect(carb.categories).toContain('carb')
    expect(veg.categories).toContain('vegetable')
    expect(ids(items)).not.toContain('old')
    // לחם מתאים רק לבוקר
    expect(ids(items)).not.toContain('bread')
  })

  it('accepts any of the slot categories', () => {
    const items = recommendMeal(
      input({ mealType: 'breakfast', template: DEFAULT_MEAL_TEMPLATES.breakfast }),
    )
    expect(ids(items)).toEqual(['cheese', 'bread', 'apple'])
  })

  it('never repeats a food within the meal', () => {
    const items = recommendMeal(
      input({ template: DEFAULT_MEAL_TEMPLATES.lunch, mealType: 'lunch' }),
    )
    expect(new Set(ids(items)).size).toBe(items.length)
  })

  it('is deterministic for the same random seed', () => {
    expect(recommendMeal(input({ rng: seededRng(7) }))).toEqual(
      recommendMeal(input({ rng: seededRng(7) })),
    )
  })

  it('skips a slot when nothing fits', () => {
    const items = recommendMeal(input({ template: [{ categories: ['fat'] }] }))
    expect(items).toEqual([])
  })

  it('keeps locked items and fills only the other slots', () => {
    const locked: MealItem[] = [
      { foodId: 'fish', name: 'דג', categories: ['protein'] },
      { name: 'סלט של אמא', categories: ['vegetable'] },
    ]
    const items = recommendMeal(input({ locked }))
    expect(items.slice(0, 2)).toEqual(locked)
    expect(items).toHaveLength(3)
    expect(items[2].categories).toContain('carb')
  })

  it('a food of several types fills a slot for each of its types (v2.17.2)', () => {
    const quiche = food('quiche', 'פשטידה', { categories: ['protein', 'carb'] })
    // רק הפשטידה מתאימה לחלבון, אז היא נבחרת לשם ומכסה גם את הפחמימה
    const foods = [quiche, ...FOODS.filter((f) => !f.categories.includes('protein'))]
    for (const seed of [1, 2, 3, 4, 5]) {
      const items = recommendMeal(input({ foods, rng: seededRng(seed) }))
      expect(ids(items)).toContain('quiche')
      expect(items).toHaveLength(2)
      expect(items.filter((i) => i.categories.includes('carb'))).toHaveLength(1)
    }
  })

  it('a locked food of several types covers a slot for each of its types (v2.17.2)', () => {
    const locked: MealItem[] = [{ name: 'פשטידה', categories: ['protein', 'carb'] }]
    const items = recommendMeal(input({ locked }))
    expect(items).toHaveLength(2)
    expect(items[1].categories).toEqual(['vegetable'])
  })

  it('a food of several types covers one slot per type, not two slots of the same type', () => {
    const locked: MealItem[] = [{ name: 'סלט עם עוף', categories: ['vegetable', 'protein'] }]
    const items = recommendMeal(input({ template: DEFAULT_MEAL_TEMPLATES.lunch, locked }))
    expect(
      items
        .slice(1)
        .map((i) => i.categories[0])
        .sort(),
    ).toEqual(['carb', 'vegetable'])
  })

  it('ignores the old meat and dairy marks (v2.4.0)', () => {
    const template = [{ categories: ['protein' as const] }, { categories: ['dairy' as const] }]
    const items = recommendMeal(
      input({ template, locked: [{ foodId: 'beef', name: 'בקר', categories: ['protein'] }] }),
    )
    expect(ids(items)).toEqual(['beef', 'cheese'])
  })
})

describe('scoreFood', () => {
  const chicken = FOODS[0]
  const usage = (dates: string[]) => new Map([['chicken', dates]])

  it('penalizes the same day most, then the same week, then recent days', () => {
    const fresh = scoreFood(chicken, '2026-12-08', new Map())
    const sameDay = scoreFood(chicken, '2026-12-08', usage(['2026-12-08']))
    const sameWeek = scoreFood(chicken, '2026-12-08', usage(['2026-12-06']))
    const lastWeek = scoreFood(chicken, '2026-12-08', usage(['2026-12-01']))
    const longAgo = scoreFood(chicken, '2026-12-08', usage(['2026-11-01']))
    expect(sameDay).toBeLessThan(sameWeek)
    expect(sameWeek).toBeLessThan(lastWeek)
    expect(lastWeek).toBeLessThan(fresh)
    expect(longAgo).toBe(fresh)
  })

  it('gives favorites a bonus', () => {
    expect(scoreFood({ ...chicken, favorite: true }, '2026-12-08', new Map())).toBeGreaterThan(
      scoreFood(chicken, '2026-12-08', new Map()),
    )
  })
})

describe('recommendMany', () => {
  it('varies proteins across a week using its own picks as history', () => {
    const dates = ['2026-12-06', '2026-12-07', '2026-12-08']
    const plan = recommendMany(
      dates.map((date) => ({ date, mealType: 'dinner' as const })),
      {
        foods: FOODS,
        usage: new Map(),
        rng: seededRng(3),
        templates: undefined,
      },
    )
    const proteins = dates.map(
      (date) => plan.get(targetKey({ date, mealType: 'dinner' }))![0].foodId,
    )
    // שלושה חלבונים במאגר ושלושה ימים: בדרך כלל שונים, ותמיד לא אותו אחד שלוש פעמים
    expect(new Set(proteins).size).toBeGreaterThan(1)
  })

  it('reads history from saved days', () => {
    const day: Day = {
      date: '2026-12-07',
      meals: {
        dinner: {
          items: [
            { foodId: 'chicken', name: 'עוף', categories: ['protein'] },
            { name: 'חופשי', categories: ['other'] },
          ],
          diners: 2,
          source: 'manual',
        },
      },
    } as Day
    expect(usageFromDays([day])).toEqual(new Map([['chicken', ['2026-12-07']]]))
  })
})

describe('leftovers in recommendations', () => {
  const stew = {
    foodId: 'beef',
    name: 'בקר',
    categories: ['protein' as const],
    from: '2026-12-07',
    servings: 3,
  }

  it('prefers available leftovers for a matching slot', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const items = recommendMeal(input({ rng: seededRng(seed), leftovers: [stew], diners: 2 }))
      expect(items[0]).toMatchObject({ foodId: 'beef', leftoverFrom: '2026-12-07', servings: 2 })
    }
  })

  describe('completes leftovers that are not enough for everyone (v2.27.1)', () => {
    const one = { ...stew, servings: 1 }
    const protein = [{ categories: ['protein' as const] }]
    const run = (extra: Partial<RecommendInput>, seed = 1) =>
      recommendMeal(
        input({ rng: seededRng(seed), leftovers: [one], diners: 3, template: protein, ...extra }),
      )

    it('adds another dish of the same kind for the missing servings', () => {
      for (let seed = 0; seed < 20; seed++) {
        const items = run({ template: DEFAULT_MEAL_TEMPLATES.dinner }, seed)
        expect(items.map((i) => [i.categories[0], i.servings])).toEqual([
          ['protein', 1],
          ['protein', 2],
          ['carb', 3],
          ['vegetable', 3],
        ])
        expect(items[0].leftoverFrom).toBe('2026-12-07')
        expect(items[1].leftoverFrom).toBeUndefined()
        expect(items[1].foodId).not.toBe('beef')
      }
    })

    it('adds nothing when the leftovers are enough', () => {
      expect(run({ diners: 1 })).toHaveLength(1)
    })

    it('completes locked leftovers, and counts other locked dishes', () => {
      const locked: MealItem[] = [
        {
          foodId: 'beef',
          name: 'בקר',
          categories: ['protein'],
          servings: 1,
          leftoverFrom: '2026-12-07',
        },
      ]
      expect(run({ leftovers: [], locked }).map((i) => i.servings)).toEqual([1, 2])
      const tuna: MealItem = { name: 'טונה', categories: ['protein'], servings: 2 }
      expect(run({ leftovers: [], locked: [...locked, tuna] })).toHaveLength(2)
    })

    it('uses other leftovers first, and cooks only what is still missing', () => {
      const fish = { ...one, foodId: 'fish', name: 'דג' }
      const items = run({ leftovers: [one, fish] })
      expect(items.map((i) => [i.foodId, i.servings])).toEqual([
        ['beef', 1],
        ['fish', 1],
        ['chicken', 1],
      ])
    })

    it('keeps the limits of the meal', () => {
      expect(ids(run({ sameDay: (id) => id === 'chicken' }))).toEqual(['beef', 'fish'])
      expect(ids(run({ weekMaxReached: () => true }))).toEqual(['beef'])
      const other = [{ categories: ['protein' as const], protein: 'meat' as const }]
      const foods = [
        food('beef', 'בקר', { meat: true }),
        food('steak', 'סטייק', { meat: true }),
        food('tofu', 'טופו'),
      ]
      for (let seed = 0; seed < 10; seed++)
        expect(ids(run({ foods, template: other }, seed))).toEqual(['beef', 'steak'])
    })

    it('completes every kind that a mixed dish is short of', () => {
      const foods = [
        food('pie', 'פשטידה', { categories: ['protein', 'carb'] }),
        food('tofu', 'טופו'),
        food('rice', 'אורז', { categories: ['carb'] }),
      ]
      const pie = { ...one, foodId: 'pie', categories: ['protein' as const, 'carb' as const] }
      const template = [...protein, { categories: ['carb' as const] }]
      const items = run({ foods, leftovers: [pie], template })
      expect(items.map((i) => [i.foodId, i.servings])).toEqual([
        ['pie', 1],
        ['tofu', 2],
        ['rice', 2],
      ])
    })

    it('cooks a dish only some diners like for them, when no dish suits everyone', () => {
      const foods = [food('beef', 'בקר'), food('tofu', 'טופו', { likedBy: ['a', 'b'] })]
      const dinerIds = ['c', 'a', 'b']
      expect(run({ foods, dinerIds })[1]).toMatchObject({
        foodId: 'tofu',
        servings: 2,
        dinerIds: ['a', 'b'],
      })
      // מתאים רק לאחד, וחסרות שתי מנות
      const few = [food('beef', 'בקר'), food('tofu', 'טופו', { likedBy: ['a'] })]
      expect(run({ foods: few, dinerIds })).toHaveLength(1)
    })

    it('completes the leftovers of one side of a split dish', () => {
      const foods = [
        food('beef', 'בקר', { likedBy: ['a', 'b'] }),
        food('steak', 'סטייק', { likedBy: ['a', 'b'] }),
        food('tofu', 'טופו', { likedBy: ['c'] }),
      ]
      for (let seed = 0; seed < 10; seed++) {
        const items = run({ foods, dinerIds: ['a', 'b', 'c'] }, seed)
        const of = (id: string) => items.find((i) => i.foodId === id)
        expect(of('tofu')).toMatchObject({ servings: 1, dinerIds: ['c'] })
        if (of('beef')) expect(of('steak')).toMatchObject({ servings: 1, dinerIds: ['a', 'b'] })
      }
    })
  })

  it('ignores leftovers cooked earlier the same day (v2.12.1)', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const items = recommendMeal(
        input({ rng: seededRng(seed), leftovers: [stew], date: '2026-12-07', diners: 2 }),
      )
      expect(items.some((i) => i.leftoverFrom)).toBe(false)
    }
  })

  it('does not hand out the same leftovers twice in one plan', () => {
    const targets = ['2026-12-08', '2026-12-09'].map((date) => ({
      date,
      mealType: 'dinner' as const,
    }))
    const plan = recommendMany(targets, {
      foods: FOODS,
      usage: new Map(),
      rng: seededRng(1),
      templates: undefined,
      diners: 2,
      leftoversFor: () => [stew],
    })
    const first = plan.get(targetKey(targets[0]))!
    const second = plan.get(targetKey(targets[1]))!
    expect(first[0]).toMatchObject({ leftoverFrom: '2026-12-07', servings: 2 })
    // נשארה מנה אחת
    expect(second[0]).toMatchObject({ leftoverFrom: '2026-12-07', servings: 1 })
  })
})

describe('servings in recommendations', () => {
  it('fills servings from the diners of each meal, or what the food yields', () => {
    const targets = [
      { date: '2026-12-06', mealType: 'lunch' as const },
      { date: '2026-12-06', mealType: 'dinner' as const },
    ]
    const foods = FOODS.map((f, i) => (i === 0 ? { ...f, yieldServings: 8 } : f))
    const plan = recommendMany(targets, {
      foods,
      usage: new Map(),
      rng: seededRng(2),
      templates: undefined,
      diners: 2,
      dinersFor: (t) => (t.mealType === 'lunch' ? 2 : 3),
    })
    for (const t of targets) {
      const diners = t.mealType === 'lunch' ? 2 : 3
      for (const item of plan.get(targetKey(t))!) {
        const food = foods.find((f) => f.id === item.foodId)
        if (item.leftoverFrom) expect(item.servings).toBeLessThanOrEqual(diners)
        else expect(item.servings).toBe(food?.yieldServings ?? diners)
      }
    }
  })
})

describe('leftovers and quick days in a weekly plan (v1.7.0)', () => {
  const only = (foods: FoodWithId[]) => ({
    foods,
    usage: new Map(),
    rng: seededRng(5),
    templates: {
      lunch: [{ categories: ['protein' as const] }],
      dinner: [{ categories: ['protein' as const] }],
    },
    diners: 2,
  })

  it('plans the leftovers of a dish it picked into the next fitting meals', () => {
    const foods = [food('stew', 'תבשיל', { yieldServings: 6 })]
    const targets = [
      { date: '2026-12-06', mealType: 'dinner' as const },
      { date: '2026-12-07', mealType: 'lunch' as const },
      { date: '2026-12-07', mealType: 'dinner' as const },
      { date: '2026-12-08', mealType: 'lunch' as const },
      { date: '2026-12-11', mealType: 'dinner' as const },
    ]
    // בסדר הפוך, כדי לוודא שהחישוב לפי הזמן
    const plan = recommendMany([...targets].reverse(), only(foods))
    const at = (i: number) => plan.get(targetKey(targets[i]))![0]
    expect(at(0)).toMatchObject({ foodId: 'stew', servings: 6 })
    expect(at(0).leftoverFrom).toBeUndefined()
    expect(at(1)).toMatchObject({ foodId: 'stew', leftoverFrom: '2026-12-06', servings: 2 })
    // v2.26.0: לא שוב באותו יום, אלא למחרת
    expect(at(2)).toBeUndefined()
    expect(at(3)).toMatchObject({ foodId: 'stew', leftoverFrom: '2026-12-06', servings: 2 })
    // אחרי יותר מיומיים: הכנה חדשה
    expect(at(4).leftoverFrom).toBeUndefined()
  })

  it('never plans leftovers on the day the dish is cooked (v2.12.1)', () => {
    const foods = [
      food('stew', 'תבשיל', { yieldServings: 6, mealTypes: ['lunch', 'dinner'] }),
      food('egg', 'ביצה', { mealTypes: ['lunch', 'dinner'] }),
    ]
    for (let seed = 1; seed <= 30; seed++) {
      const plan = recommendMany(
        ['2026-12-06', '2026-12-07', '2026-12-08'].flatMap((date) =>
          (['lunch', 'dinner'] as const).map((mealType) => ({ date, mealType })),
        ),
        { ...only(foods), rng: seededRng(seed) },
      )
      for (const [key, items] of plan) {
        const date = key.split(':')[0]
        for (const item of items) {
          if (item.leftoverFrom) expect(item.leftoverFrom < date).toBe(true)
        }
      }
    }
  })

  it('leaves a keepsDays 0 dish out of later meals of the same day (v2.12.1)', () => {
    const foods = [food('salad', 'סלט', { yieldServings: 6, keepsDays: 0 })]
    const plan = recommendMany(
      [
        { date: '2026-12-06', mealType: 'lunch' },
        { date: '2026-12-06', mealType: 'dinner' },
      ],
      only(foods),
    )
    expect(plan.get('2026-12-06:lunch')).toHaveLength(1)
    expect(plan.get('2026-12-06:dinner')).toEqual([])
  })

  it('offers leftovers only to meals the food fits', () => {
    const foods = [
      food('stew', 'תבשיל', { yieldServings: 6, mealTypes: ['dinner'] }),
      food('egg', 'ביצה', { mealTypes: ['lunch'] }),
    ]
    const plan = recommendMany(
      [
        { date: '2026-12-06', mealType: 'dinner' },
        { date: '2026-12-07', mealType: 'lunch' },
      ],
      only(foods),
    )
    expect(plan.get('2026-12-07:lunch')![0].foodId).toBe('egg')
  })

  it('picks quick dishes on a quick day, and falls back when there are none', () => {
    const foods = [
      food('roast', 'צלי', { prep: { activeMinutes: 20, oven: { tempC: 180, minutes: 120 } } }),
      food('omelet', 'חביתה', { prep: { activeMinutes: 10 } }),
    ]
    for (let seed = 1; seed < 20; seed++) {
      const plan = recommendMany([{ date: '2026-12-06', mealType: 'dinner' }], {
        ...only(foods),
        rng: seededRng(seed),
        maxMinutesFor: () => 30,
      })
      expect(plan.get('2026-12-06:dinner')![0].foodId).toBe('omelet')
    }
    const slow = recommendMany([{ date: '2026-12-06', mealType: 'dinner' }], {
      ...only([foods[0]]),
      maxMinutesFor: () => 30,
    })
    expect(slow.get('2026-12-06:dinner')![0].foodId).toBe('roast')
  })
})

describe('cook (v1.10.0)', () => {
  const foods = [
    food('dana-chicken', 'עוף של דנה', { cooks: ['dana'] }),
    food('yossi-beef', 'בקר של יוסי', { cooks: ['yossi'] }),
    food('rice', 'אורז', { categories: ['carb'] }),
  ]
  const template = [{ categories: ['protein' as const] }, { categories: ['carb' as const] }]

  it('picks only foods the cook knows, and foods anyone can make', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const items = recommendMeal(input({ foods, template, cook: 'dana', rng: seededRng(seed) }))
      expect(items.map((i) => i.foodId).sort()).toEqual(['dana-chicken', 'rice'])
    }
  })

  it('leaves a slot empty when the cook knows nothing that fits', () => {
    const items = recommendMeal(input({ foods, template, cook: 'noa' }))
    expect(items.map((i) => i.foodId)).toEqual(['rice'])
  })

  it('uses the cook of each target in a multi-meal plan', () => {
    const plan = recommendMany(
      [
        { date: '2026-12-08', mealType: 'dinner' },
        { date: '2026-12-09', mealType: 'dinner' },
      ],
      {
        foods,
        usage: new Map(),
        rng: seededRng(3),
        templates: { dinner: template },
        cookFor: (t) => (t.date === '2026-12-08' ? 'dana' : 'yossi'),
      },
    )
    expect(plan.get('2026-12-08:dinner')?.[0].foodId).toBe('dana-chicken')
    expect(plan.get('2026-12-09:dinner')?.[0].foodId).toBe('yossi-beef')
  })
})

describe('meat and non-meat protein (v2.19.0)', () => {
  const foods: FoodWithId[] = [
    food('chicken', 'עוף', { meat: true }),
    food('beef', 'בקר', { meat: true }),
    food('tofu', 'טופו'),
    food('eggs', 'ביצים'),
    food('rice', 'אורז', { categories: ['carb'] }),
    food('salad', 'סלט', { categories: ['vegetable'] }),
  ]
  const meat = new Set(['chicken', 'beef'])
  const protein = (items: MealItem[]) => items.find((i) => i.categories.includes('protein'))

  it('picks only the protein kind the slot asks for', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const lunch = recommendMeal(
        input({
          foods,
          rng: seededRng(seed),
          template: [{ categories: ['protein'], protein: 'meat' }, { categories: ['carb'] }],
        }),
      )
      expect(meat.has(protein(lunch)!.foodId!)).toBe(true)
      const dinner = recommendMeal(
        input({
          foods,
          rng: seededRng(seed),
          template: [{ categories: ['protein'], protein: 'nonMeat' }, { categories: ['carb'] }],
        }),
      )
      expect(meat.has(protein(dinner)!.foodId!)).toBe(false)
    }
  })

  it('takes any protein when the slot does not say', () => {
    const picked = new Set<string>()
    for (let seed = 1; seed <= 40; seed++) {
      picked.add(protein(recommendMeal(input({ foods, rng: seededRng(seed) })))!.foodId!)
    }
    expect([...picked].some((id) => meat.has(id))).toBe(true)
    expect([...picked].some((id) => !meat.has(id))).toBe(true)
  })

  it('counts a locked meat dish as the protein of a non-meat slot', () => {
    const items = recommendMeal(
      input({
        foods,
        template: [{ categories: ['protein'], protein: 'nonMeat' }, { categories: ['carb'] }],
        locked: [{ foodId: 'beef', name: 'בקר', categories: ['protein'] }],
      }),
    )
    expect(ids(items)).toEqual(['beef', 'rice'])
  })

  it('leaves the slot empty when nothing of the kind fits', () => {
    const items = recommendMeal(
      input({
        foods: foods.filter((f) => !f.meat),
        template: [{ categories: ['protein'], protein: 'meat' }, { categories: ['carb'] }],
      }),
    )
    expect(ids(items)).toEqual(['rice'])
  })

  it('keeps a slot of other kinds open to every food', () => {
    const items = recommendMeal(
      input({
        foods: [
          food('chicken', 'עוף', { meat: true }),
          food('yogurt', 'יוגורט', { categories: ['dairy'] }),
        ],
        template: [{ categories: ['protein', 'dairy'], protein: 'nonMeat' }],
      }),
    )
    expect(ids(items)).toEqual(['yogurt'])
  })

  it('does not fill a non-meat protein slot with a meat pie picked for the carb', () => {
    const pie = food('pie', 'פשטידת בשר', { categories: ['protein', 'carb'], meat: true })
    for (let seed = 1; seed <= 20; seed++) {
      const items = recommendMeal(
        input({
          foods: [pie, food('tofu', 'טופו'), food('rice', 'אורז', { categories: ['carb'] })],
          rng: seededRng(seed),
          template: [{ categories: ['carb'] }, { categories: ['protein'], protein: 'nonMeat' }],
        }),
      )
      expect(ids(items)).toEqual(['rice', 'tofu'])
    }
  })

  it('offers meat leftovers only to a slot that takes meat', () => {
    const leftovers = [
      {
        foodId: 'chicken',
        name: 'עוף',
        categories: ['protein' as const],
        from: '2026-12-07',
        servings: 2,
      },
    ]
    const dinner = recommendMeal(
      input({
        foods,
        leftovers,
        diners: 2,
        template: [{ categories: ['protein'], protein: 'nonMeat' }],
      }),
    )
    expect(dinner[0].leftoverFrom).toBeUndefined()
    const lunch = recommendMeal(
      input({
        foods,
        leftovers,
        diners: 2,
        template: [{ categories: ['protein'], protein: 'meat' }],
      }),
    )
    expect(lunch[0]).toMatchObject({ foodId: 'chicken', leftoverFrom: '2026-12-07' })
  })
})

describe('small and large carbs (v2.20.0)', () => {
  const foods: FoodWithId[] = [
    food('rice', 'אורז', { categories: ['carb'], carbSize: 'large' }),
    food('bread', 'לחם', { categories: ['carb'], carbSize: 'small' }),
    food('pasta', 'פסטה', { categories: ['carb'] }),
  ]
  const pick = (carb: 'small' | 'large' | undefined, seed: number, list = foods) =>
    ids(
      recommendMeal(
        input({
          foods: list,
          rng: seededRng(seed),
          template: [{ categories: ['carb'], ...(carb ? { carb } : {}) }],
        }),
      ),
    )

  it('picks only the size the slot asks for, and any carb when it does not say', () => {
    const any = new Set<string | undefined>()
    for (let seed = 1; seed <= 40; seed++) {
      expect(pick('large', seed)).toEqual(['rice'])
      expect(pick('small', seed)).toEqual(['bread'])
      any.add(pick(undefined, seed)[0])
    }
    expect(any).toEqual(new Set(['rice', 'bread', 'pasta']))
  })

  it('leaves the slot empty when no carb is marked with that size', () => {
    expect(pick('small', 1, [foods[0], foods[2]])).toEqual([])
  })

  it('does not fill a small carb slot through a dish picked for its protein', () => {
    const items = recommendMeal(
      input({
        foods: [
          food('pie', 'פשטידה', { categories: ['protein', 'carb'], carbSize: 'large' }),
          foods[1],
        ],
        template: [{ categories: ['protein'] }, { categories: ['carb'], carb: 'small' }],
      }),
    )
    expect(ids(items)).toEqual(['bread'])
  })
})

describe('no-oven meals and allowed days (v2.20.0)', () => {
  const oven = { prep: { oven: { tempC: 180, minutes: 40 } } }
  const protein = [{ categories: ['protein' as const] }]

  it('never picks an oven dish for a no-oven meal, even when nothing else fits', () => {
    const roast = food('roast', 'צלי', { ...oven, favorite: true })
    for (let seed = 1; seed <= 20; seed++) {
      const items = recommendMeal(
        input({
          foods: [roast, food('tofu', 'טופו')],
          template: protein,
          noOven: true,
          rng: seededRng(seed),
        }),
      )
      expect(ids(items)).toEqual(['tofu'])
    }
    expect(recommendMeal(input({ foods: [roast], template: protein, noOven: true }))).toEqual([])
    expect(ids(recommendMeal(input({ foods: [roast], template: protein })))).toEqual(['roast'])
  })

  it('picks a dish only on its days, and serves its leftovers in a no-oven meal after them', () => {
    // חמישי, שישי ושבת. הצלי רק בשישי, בתנור, ומספיק ליומיים
    const roast = food('roast', 'צלי', { ...oven, allowedDays: [5], yieldServings: 4 })
    const targets = ['2026-12-17', '2026-12-18', '2026-12-19'].map((date) => ({
      date,
      mealType: 'dinner' as const,
    }))
    const plan = recommendMany(targets, {
      foods: [roast],
      usage: new Map(),
      rng: seededRng(1),
      templates: { dinner: protein },
      diners: 2,
      noOvenFor: (t) => t.date !== '2026-12-18',
    })
    const [thursday, friday, saturday] = targets.map((t) => plan.get(targetKey(t))!)
    expect(thursday).toEqual([])
    expect(friday.map((i) => [i.foodId, i.leftoverFrom])).toEqual([['roast', undefined]])
    expect(saturday.map((i) => [i.foodId, i.leftoverFrom])).toEqual([['roast', '2026-12-18']])
  })
})

describe('dishes prepared only for some of their meals (v2.20.0)', () => {
  it('prepares the salad for dinner only, and serves its leftovers at lunch', () => {
    const salad = food('salad', 'סלט ירקות', {
      categories: ['vegetable'],
      prepMeals: ['dinner'],
      yieldServings: 4,
    })
    const slot = [{ categories: ['vegetable' as const] }]
    const targets = [
      { date: '2026-12-15', mealType: 'lunch' as const },
      { date: '2026-12-15', mealType: 'dinner' as const },
      { date: '2026-12-16', mealType: 'lunch' as const },
    ]
    const plan = recommendMany(targets, {
      foods: [salad],
      usage: new Map(),
      rng: seededRng(1),
      templates: { lunch: slot, dinner: slot },
      diners: 2,
    })
    const [lunch, dinner, nextLunch] = targets.map((t) =>
      plan.get(targetKey(t))!.map((i) => [i.foodId, i.leftoverFrom]),
    )
    expect(lunch).toEqual([])
    expect(dinner).toEqual([['salad', undefined]])
    expect(nextLunch).toEqual([['salad', '2026-12-15']])
  })
})

describe('named diners (v2.24.0)', () => {
  const likes = (id: string, likedBy?: string[], extra: Partial<Food> = {}) =>
    food(id, id, { ...(likedBy ? { likedBy } : {}), ...extra })
  const protein = [{ categories: ['protein' as const] }]
  const run = (foods: FoodWithId[], extra: Partial<RecommendInput> = {}, seed = 1) =>
    recommendMeal(
      input({
        foods,
        template: protein,
        diners: 2,
        dinerIds: ['a', 'b'],
        rng: seededRng(seed),
        ...extra,
      }),
    )
  const seeds = Array.from({ length: 30 }, (_, i) => i + 1)

  it('picks only dishes that everyone at the meal likes', () => {
    const foods = [likes('onlyA', ['a']), likes('onlyB', ['b']), likes('both', ['a', 'b'])]
    for (const s of seeds) {
      expect(ids(run(foods, {}, s))).toEqual(['both'])
      expect(ids(run(foods, { diners: 1, dinerIds: ['a'] }, s))).not.toContain('onlyB')
    }
    // מאכל שלא סומן בו אף אחד מתאים לכולם
    expect(ids(run([likes('onlyA', ['a']), likes('plain')]))).toEqual(['plain'])
  })

  it('splits one dish when no single one suits everyone', () => {
    const items = run([likes('onlyA', ['a']), likes('onlyB', ['b'])], { diners: 3 })
    expect(items.map((i) => i.dinerIds).sort()).toEqual([['a'], ['b']])
    // האורח אוכל אחד מהם, והמנות לפי מי שאוכל
    expect(items.reduce((n, i) => n + (i.servings ?? 0), 0)).toBe(3)
  })

  it('splits only one component of the meal', () => {
    const foods = [
      likes('p1', ['a']),
      likes('p2', ['b']),
      likes('c1', ['a'], { categories: ['carb'] }),
      likes('c2', ['b'], { categories: ['carb'] }),
    ]
    const items = run(foods, {
      template: [{ categories: ['protein'] }, { categories: ['carb'] }],
    })
    expect(ids(items).sort()).toEqual(['p1', 'p2'])
  })

  it('splits only when the whole meal is ready in time', () => {
    const minutes = (n: number) => ({ prep: { activeMinutes: n } })
    const foods = [likes('onlyA', ['a'], minutes(20)), likes('onlyB', ['b'], minutes(20))]
    expect(run(foods, { maxMinutes: 30 })).toEqual([])
    expect(run(foods, { maxMinutes: 40 })).toHaveLength(2)
    expect(run(foods)).toHaveLength(2)
    // פיצול בזמן עדיף על מאכל לכולם שלוקח יותר מהזמן, ובלי פיצול אפשרי הוא נבחר
    const slow = likes('slow', undefined, minutes(120))
    expect(run([...foods, slow], { maxMinutes: 40 })).toHaveLength(2)
    expect(ids(run([...foods, slow], { maxMinutes: 30 }))).toEqual(['slow'])
  })

  it('uses leftovers for part of the diners without adding preparation', () => {
    const foods = [
      likes('left', ['a'], { prep: { activeMinutes: 60 } }),
      likes('onlyB', ['b'], { prep: { activeMinutes: 20 } }),
    ]
    const leftovers = [
      {
        foodId: 'left',
        name: 'left',
        categories: ['protein' as const],
        from: '2026-12-07',
        servings: 3,
      },
    ]
    const items = run(foods, { maxMinutes: 30, leftovers })
    expect(items.find((i) => i.foodId === 'left')).toMatchObject({
      leftoverFrom: '2026-12-07',
      servings: 1,
      dinerIds: ['a'],
    })
    expect(ids(items)).toContain('onlyB')
  })

  it('completes a requested dish for the diners who do not like it', () => {
    const target = { date: '2026-12-08', mealType: 'dinner' as const }
    const plan = recommendMany([target], {
      foods: [likes('kid', ['b']), likes('onlyA', ['a']), likes('both', ['a', 'b'])],
      templates: { dinner: protein },
      usage: new Map(),
      rng: seededRng(1),
      diners: 3,
      dinerIdsFor: () => ['a', 'b'],
      requestedFor: () => ['kid'],
    }).get(targetKey(target))!
    expect(plan[0]).toMatchObject({ foodId: 'kid', dinerIds: ['b'], guests: 1, servings: 2 })
    expect(plan).toHaveLength(2)
    expect(plan[1]).toMatchObject({ dinerIds: ['a'], servings: 1 })
  })

  it('keeps the extra servings of a split dish as leftovers', () => {
    const plan = recommendMany(
      [
        { date: '2026-12-08', mealType: 'dinner' },
        { date: '2026-12-09', mealType: 'dinner' },
      ],
      {
        foods: [likes('onlyA', ['a'], { yieldServings: 2 }), likes('onlyB', ['b'])],
        templates: { dinner: protein },
        usage: new Map(),
        rng: seededRng(3),
        dinersFor: () => 2,
        dinerIdsFor: () => ['a', 'b'],
      },
    )
    const second = plan.get('2026-12-09:dinner')!
    expect(second.find((i) => i.foodId === 'onlyA')?.leftoverFrom).toBe('2026-12-08')
  })
})

describe('dishes with a weekly maximum (v2.23.0)', () => {
  const slot = [{ categories: ['protein' as const] }]
  // ראשון 13 עד שבת 19, ועוד ראשון ושני של השבוע הבא
  const targets = Array.from({ length: 9 }, (_, i) => ({
    date: `2026-12-${13 + i}`,
    mealType: 'dinner' as const,
  }))
  const plan = (foods: FoodWithId[], extra: Partial<Parameters<typeof recommendMany>[1]> = {}) => {
    const result = recommendMany(targets, {
      foods,
      usage: new Map(),
      rng: seededRng(1),
      templates: { dinner: slot },
      diners: 2,
      week: { served: new Map(), weekStartDay: 0, limits: [] },
      ...extra,
    })
    return targets.map((t) => result.get(targetKey(t))![0])
  }

  it('stops at the maximum, and starts counting again in the next week', () => {
    const chosen = plan([food('egg', 'ביצה', { maxPerWeek: 3 })]).map((i) => i?.foodId ?? '-')
    expect(chosen).toEqual(['egg', 'egg', 'egg', '-', '-', '-', '-', 'egg', 'egg'])
  })

  it('counts what is already in the menu, also later in the week', () => {
    const egg = [food('egg', 'ביצה', { maxPerWeek: 3 })]
    const served: Served = new Map([
      ['egg', ['2026-12-18', '2026-12-19'].map((date) => ({ date, mealType: 'lunch' as const }))],
    ])
    const week = { served, weekStartDay: 0 as const, limits: [] }
    expect(plan(egg, { week }).map((i) => i?.foodId ?? '-')).toEqual([
      'egg',
      ...Array<string>(6).fill('-'),
      'egg',
      'egg',
    ])
  })

  it('does not count leftovers, and still serves them after the maximum', () => {
    const cooked = (maxPerWeek: number) =>
      plan([food('egg', 'ביצה', { maxPerWeek, yieldServings: 6, keepsDays: 3 })])
        .slice(0, 7)
        .map((i) => i && (i.leftoverFrom ?? 'cooked'))
    const first = ['cooked', '2026-12-13', '2026-12-13']
    expect(cooked(1)).toEqual([...first, ...Array<undefined>(4).fill(undefined)])
    expect(cooked(2)).toEqual([...first, 'cooked', '2026-12-16', '2026-12-16', undefined])
  })

  it('saves the place of a dish that was requested for later in the week', () => {
    const chosen = plan([food('egg', 'ביצה', { maxPerWeek: 1 }), food('tofu', 'טופו')], {
      requestedFor: (t) => (t.date === '2026-12-18' ? ['egg'] : []),
    }).slice(0, 7)
    expect(chosen.map((i) => i.foodId)).toEqual([...Array<string>(5).fill('tofu'), 'egg', 'tofu'])
  })

  it('counts the dishes of a shared limit together', () => {
    const eggs = [food('omelette', 'חביתה'), food('shakshuka', 'שקשוקה', { maxPerWeek: 1 })]
    const limits = [{ name: 'ביצה', max: 3, foods: ['omelette', 'shakshuka'] }]
    for (let seed = 1; seed <= 20; seed++) {
      const week = plan(eggs, {
        rng: seededRng(seed),
        week: { served: new Map(), weekStartDay: 0, limits },
      }).slice(0, 7)
      const chosen = week.flatMap((i) => (i ? [i.foodId] : []))
      expect(chosen).toHaveLength(3)
      expect(chosen.filter((id) => id === 'shakshuka').length).toBeLessThanOrEqual(1)
    }
  })

  it('keeps a locked item, and does not pick the dish for one meal beyond the maximum', () => {
    const egg = food('egg', 'ביצה', { maxPerWeek: 1 })
    const full = { foods: [egg], template: slot, weekMaxReached: () => true }
    expect(recommendMeal(input(full))).toEqual([])
    const item: MealItem = { foodId: 'egg', name: 'ביצה', categories: ['protein'] }
    expect(recommendMeal(input({ ...full, locked: [item] }))).toEqual([item])
  })
})

describe('the same dish twice in one day (v2.26.0)', () => {
  const DAY = '2026-12-08'
  const NEXT = '2026-12-09'
  const templates = {
    breakfast: [{ categories: ['protein' as const] }],
    lunch: [{ categories: ['protein' as const] }],
    dinner: [{ categories: ['protein' as const] }],
  }
  const plan = (
    targets: Parameters<typeof recommendMany>[0],
    foods: FoodWithId[],
    extra: Partial<Parameters<typeof recommendMany>[1]> = {},
    seed = 1,
  ) =>
    recommendMany(targets, {
      foods,
      usage: new Map(),
      rng: seededRng(seed),
      templates,
      diners: 2,
      ...extra,
    })
  const lunchAndDinner = (date: string) => [
    { date, mealType: 'lunch' as const },
    { date, mealType: 'dinner' as const },
  ]
  const saved = (mealType: 'lunch' | 'dinner', item: Partial<MealItem>) =>
    eatenIn([
      {
        date: DAY,
        meals: { [mealType]: { items: [{ name: 'x', categories: ['protein'], ...item }] } },
      } as unknown as Day,
    ])

  it('leaves a slot empty rather than repeat a dish, and uses it again the next day', () => {
    const result = plan([...lunchAndDinner(DAY), ...lunchAndDinner(NEXT)], [food('egg', 'ביצה')])
    expect([...result.values()].map(ids)).toEqual([['egg'], [], ['egg'], []])
  })

  it('serves the same leftovers in only one meal of a day', () => {
    const foods = [food('stew', 'תבשיל', { yieldServings: 6 }), food('fish', 'דג')]
    for (let seed = 1; seed <= 30; seed++) {
      const result = plan([...lunchAndDinner(DAY), ...lunchAndDinner(NEXT)], foods, {}, seed)
      for (const date of [DAY, NEXT]) {
        const day = lunchAndDinner(date).flatMap((t) => ids(result.get(targetKey(t))!))
        expect(new Set(day).size).toBe(2)
      }
    }
  })

  it('counts saved meals of the day, also later ones and leftovers', () => {
    const foods = [food('egg', 'ביצה'), food('fish', 'דג')]
    for (let seed = 1; seed <= 20; seed++) {
      for (const leftoverFrom of [undefined, '2026-12-07']) {
        const eaten = saved('dinner', { foodId: 'egg', leftoverFrom })
        const result = plan([{ date: DAY, mealType: 'lunch' }], foods, { eaten }, seed)
        expect(ids(result.get(`${DAY}:lunch`)!)).toEqual(['fish'])
      }
    }
  })

  it('does not take a dish that was requested for a later meal of the day', () => {
    const foods = [food('egg', 'ביצה'), food('fish', 'דג')]
    for (let seed = 1; seed <= 20; seed++) {
      const requestedFor = (t: { mealType: string }) => (t.mealType === 'dinner' ? ['egg'] : [])
      const result = plan(lunchAndDinner(DAY), foods, { requestedFor }, seed)
      expect([...result.values()].map(ids)).toEqual([['fish'], ['egg']])
    }
  })

  it('ignores a meal that is not shown on the board', () => {
    const day = {
      date: DAY,
      meals: { lunch: { items: [{ foodId: 'egg', name: 'ביצה', categories: ['protein'] }] } },
    } as unknown as Day
    const dinner = { date: DAY, mealType: 'dinner' as const }
    expect(eatenSameDay(eatenIn([day]), 'egg', dinner)).toBe(true)
    expect(eatenSameDay(eatenIn([day], ['dinner']), 'egg', dinner)).toBe(false)
    expect(eatenSameDay(eatenIn([day]), 'egg', { date: DAY, mealType: 'lunch' })).toBe(false)
  })
})

describe('the same dish on consecutive days (v2.27.0)', () => {
  const templates = { dinner: [{ categories: ['protein' as const] }] }
  const dinners = (...dates: string[]) =>
    dates.map((date) => ({ date, mealType: 'dinner' as const }))
  const plan = (
    dates: string[],
    foods: FoodWithId[],
    seed: number,
    extra: Partial<Parameters<typeof recommendMany>[1]> = {},
  ) =>
    [
      ...recommendMany(dinners(...dates), {
        foods,
        usage: new Map(),
        rng: seededRng(seed),
        templates,
        diners: 2,
        ...extra,
      }).values(),
    ].flat()
  const saved = (date: string, leftoverFrom?: string) =>
    ({
      date,
      meals: {
        lunch: { items: [{ foodId: 'egg', name: 'ביצה', categories: ['protein'], leftoverFrom }] },
      },
    }) as unknown as Day
  const TWO = [food('egg', 'ביצה', { favorite: true }), food('fish', 'דג')]

  it('alternates even between two dishes', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const week = ids(
        plan(
          ['06', '07', '08', '09', '10'].map((d) => `2026-12-${d}`),
          TWO,
          seed,
        ),
      )
      expect(week).toHaveLength(5)
      week.slice(1).forEach((id, i) => expect(id).not.toBe(week[i]))
    }
  })

  it('looks at saved days on both sides, also when they are leftovers', () => {
    for (const day of [
      saved('2026-12-07'),
      saved('2026-12-09'),
      saved('2026-12-07', '2026-12-06'),
    ]) {
      for (let seed = 1; seed <= 30; seed++) {
        expect(ids(plan(['2026-12-08'], TWO, seed, { eaten: eatenIn([day]) }))).toEqual(['fish'])
      }
    }
  })

  it('repeats the dish when nothing else fits', () => {
    expect(ids(plan(['2026-12-06', '2026-12-07'], [TWO[0]], 1))).toEqual(['egg', 'egg'])
  })

  it('still serves leftovers on the next day', () => {
    const items = plan(
      ['2026-12-06', '2026-12-07'],
      [food('stew', 'תבשיל', { yieldServings: 4 })],
      1,
    )
    expect(items[1]).toMatchObject({ foodId: 'stew', leftoverFrom: '2026-12-06' })
    // שאריות מחר של מה שמכינים היום הן אותה הכנה
    const tomorrow = eatenIn([saved('2026-12-07', '2026-12-06')])
    expect(eatenNextTo(tomorrow, 'egg', '2026-12-06')).toBe(false)
    expect(eatenNextTo(tomorrow, 'egg', '2026-12-08')).toBe(true)
  })

  it('avoids a split with a dish of the day before when another one suits', () => {
    const foods = [
      food('egg', 'ביצה', { likedBy: ['a'] }),
      food('fish', 'דג', { likedBy: ['a'] }),
      food('tofu', 'טופו', { likedBy: ['b'] }),
    ]
    const eaten = eatenIn([saved('2026-12-07')])
    for (let seed = 1; seed <= 30; seed++) {
      const items = plan(['2026-12-08'], foods, seed, { eaten, dinerIdsFor: () => ['a', 'b'] })
      expect(ids(items).sort()).toEqual(['fish', 'tofu'])
    }
  })
})
