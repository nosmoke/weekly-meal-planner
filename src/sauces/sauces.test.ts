import { describe, expect, it } from 'vitest'
import type { FoodWithId } from '../data/foods'
import type { Day, Food, MealEntry, MealItem } from '../data/types'
import { leftoverRange, leftoversFor, maxKeepDays } from '../week/leftovers'
import { recommendMany, recommendMeal, seededRng } from '../recommend/recommend'
import { goesWith, pairingSuggestions } from './sauces'
import { arrangeMeal } from '../upgrades/upgrades'

// v2.8.0: רטבים (DESIGN §5.11)

function food(id: string, extra: Partial<Food> = {}): FoodWithId {
  return {
    id,
    name: id,
    categories: ['carb'],
    mealTypes: ['lunch', 'dinner'],
    ...extra,
  } as FoodWithId
}

const pesto = food('pesto', {
  categories: ['sauce'],
  yieldServings: 6,
  keepsDays: 4,
  pairsWith: ['pasta', 'tofu'],
})
const pasta = food('pasta')
const rice = food('rice')
const tofu = food('tofu', { categories: ['protein'] })
const chicken = food('chicken', { categories: ['protein'] })
const salad = food('salad', { categories: ['vegetable'] })
const FOODS = [pesto, pasta, rice, tofu, chicken, salad]

const item = (f: FoodWithId, extra: Partial<MealItem> = {}): MealItem => ({
  foodId: f.id,
  name: f.name,
  categories: f.categories,
  ...extra,
})
const meal = (items: MealItem[], diners = 2): MealEntry => ({ items, diners, source: 'manual' })
const day = (date: string, meals: Day['meals']) => ({ date, meals }) as Day

describe('pairing', () => {
  it('goes both ways, from what the sauce lists', () => {
    expect(goesWith(pesto, pasta)).toBe(true)
    expect(goesWith(pasta, pesto)).toBe(true)
    expect(goesWith(pesto, rice)).toBe(false)
    expect(goesWith(pesto, pesto)).toBe(false)
  })

  it('suggests sauces for the dishes in the meal, and dishes for its sauce', () => {
    const forPasta = pairingSuggestions([item(pasta)], FOODS, 'dinner')
    expect(forPasta.map((f) => f.id)).toEqual(['pesto'])
    const forPesto = pairingSuggestions([item(pesto)], FOODS, 'dinner')
    expect(forPesto.map((f) => f.id).sort()).toEqual(['pasta', 'tofu'])
    // לא מה שכבר בארוחה, לא מאורכב, ולא לארוחה שהוא לא מתאים לה
    expect(pairingSuggestions([item(pasta), item(pesto)], FOODS, 'dinner')).toEqual([tofu])
    expect(pairingSuggestions([item(pasta)], FOODS, 'breakfast')).toEqual([])
    expect(
      pairingSuggestions([item(pasta)], [{ ...pesto, archived: true }, pasta], 'dinner'),
    ).toEqual([])
  })

  it('shows each sauce right after the dish it goes with', () => {
    const arranged = arrangeMeal([item(pesto), item(salad), item(pasta)], FOODS)
    expect(arranged.map((a) => [a.item.foodId, a.joined])).toEqual([
      ['salad', false],
      ['pasta', false],
      ['pesto', true],
    ])
    // רוטב בלי מאכל שהולך איתו נשאר במקומו
    expect(arrangeMeal([item(pesto), item(rice)], FOODS).map((a) => a.joined)).toEqual([
      false,
      false,
    ])
  })
})

describe('sauce leftovers', () => {
  // פסטו ל-6: יומיים עם פסטה, וביום השלישי השאריות עם טופו
  const cooked = day('2026-12-06', {
    dinner: meal([item(pasta), item(pesto, { servings: 6 })]),
  })

  it('keeps for as many days as the sauce says', () => {
    const at = (date: string) =>
      leftoversFor({ date, mealType: 'dinner' }, [cooked], FOODS).map((l) => l.servings)
    expect(at('2026-12-07')).toEqual([4])
    expect(at('2026-12-10')).toEqual([4])
    expect(at('2026-12-11')).toEqual([])
    // מאכל בלי keepsDays: יומיים, כמו קודם
    expect(maxKeepDays([pasta])).toBe(2)
    expect(maxKeepDays(FOODS)).toBe(4)
    expect(leftoverRange('2026-12-06', '2026-12-12', 4)).toEqual({
      from: '2026-12-02',
      to: '2026-12-14',
    })
  })

  it('keeps nothing for the next days when it keeps for 0 days', () => {
    const fresh = food('fresh', { categories: ['vegetable'], yieldServings: 6, keepsDays: 0 })
    const days = [day('2026-12-06', { lunch: meal([item(fresh, { servings: 6 })]) })]
    const at = (date: string, mealType: 'lunch' | 'dinner') =>
      leftoversFor({ date, mealType }, days, [fresh]).map((l) => l.servings)
    // באותו יום, בארוחה מאוחרת יותר: עדיין מוצע
    expect(at('2026-12-06', 'dinner')).toEqual([4])
    // למחרת: כבר לא
    expect(at('2026-12-07', 'lunch')).toEqual([])
    expect(maxKeepDays([fresh])).toBe(2)
  })

  it('is used up across days, a little each time', () => {
    const days = [
      cooked,
      day('2026-12-07', {
        dinner: meal([item(pasta), item(pesto, { servings: 2, leftoverFrom: '2026-12-06' })]),
      }),
    ]
    const left = leftoversFor({ date: '2026-12-08', mealType: 'dinner' }, days, FOODS)
    expect(left).toMatchObject([{ foodId: 'pesto', servings: 2 }])
  })

  it('recommends a dish that goes with the leftover sauce, and adds the sauce to it', () => {
    const leftovers = leftoversFor({ date: '2026-12-08', mealType: 'dinner' }, [cooked], FOODS)
    let withTofu = 0
    for (let seed = 1; seed <= 40; seed++) {
      const items = recommendMeal({
        foods: FOODS,
        mealType: 'dinner',
        date: '2026-12-08',
        template: [{ categories: ['protein'] }],
        usage: new Map(),
        rng: seededRng(seed),
        leftovers,
        diners: 2,
      })
      const ids = items.map((i) => i.foodId)
      if (ids.includes('tofu')) {
        withTofu++
        expect(items.find((i) => i.foodId === 'pesto')).toMatchObject({
          leftoverFrom: '2026-12-06',
          servings: 2,
        })
      } else {
        // עוף לא הולך עם פסטו, ולכן בלי רוטב
        expect(ids).toEqual(['chicken'])
      }
    }
    // טופו מועדף פי 4 על עוף
    expect(withTofu).toBeGreaterThan(25)
  })

  it('spreads one batch over the week in a weekly plan', () => {
    const plan = recommendMany(
      ['2026-12-07', '2026-12-08', '2026-12-09'].map((date) => ({
        date,
        mealType: 'dinner' as const,
      })),
      {
        foods: FOODS,
        templates: { dinner: [{ categories: ['carb'] }] },
        usage: new Map(),
        rng: seededRng(3),
        diners: 2,
        leftoversFor: (t) => leftoversFor(t, [cooked], FOODS),
      },
    )
    const sauces = [...plan.values()].flatMap((items) => items.filter((i) => i.foodId === 'pesto'))
    // 4 מנות שנשארו: לכל היותר שתי ארוחות של 2, ולא יותר ממה שיש
    expect(sauces.reduce((sum, i) => sum + (i.servings ?? 0), 0)).toBeLessThanOrEqual(4)
    for (const items of plan.values()) {
      if (items.some((i) => i.foodId === 'pesto')) {
        expect(items.some((i) => i.foodId === 'pasta')).toBe(true)
      }
    }
  })
})
