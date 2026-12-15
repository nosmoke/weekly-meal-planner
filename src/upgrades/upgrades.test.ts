import { describe, expect, it } from 'vitest'
import type { FoodWithId } from '../data/foods'
import type { Food, MealItem } from '../data/types'
import {
  DEFAULT_MEAL_TEMPLATES,
  recommendMany,
  recommendMeal,
  seededRng,
} from '../recommend/recommend'
import { sanitizeFood } from '../foods/exchange'
import { arrangeMeal, freshUpgradeIds, isUpgradeOf, upgradeSuggestions } from './upgrades'

// v2.15.0: שדרוגים למנה (DESIGN §5.13)

function food(id: string, extra: Partial<Food> = {}): FoodWithId {
  return {
    id,
    name: id,
    categories: ['carb'],
    mealTypes: ['lunch', 'dinner'],
    ...extra,
  } as FoodWithId
}

const skewers = food('skewers', {
  categories: ['protein'],
  yieldServings: 4,
  upgrades: ['tortilla', 'cheese'],
})
// הטורטיה מסומנת רק לצהריים, אבל כשדרוג היא מתאימה גם לערב
const tortilla = food('tortilla', { mealTypes: ['lunch'] })
const cheese = food('cheese', { categories: ['dairy'], archived: true })
const rice = food('rice')
const salad = food('salad', { categories: ['vegetable'] })
const pesto = food('pesto', { categories: ['sauce'], pairsWith: ['tortilla'] })
const FOODS = [skewers, tortilla, cheese, rice, salad, pesto]

const item = (f: FoodWithId, extra: Partial<MealItem> = {}): MealItem => ({
  foodId: f.id,
  name: f.name,
  categories: f.categories,
  ...extra,
})

describe('upgrades', () => {
  it('belong to the dish that lists them', () => {
    expect(isUpgradeOf(tortilla, skewers)).toBe(true)
    expect(isUpgradeOf(skewers, tortilla)).toBe(false)
    expect(isUpgradeOf(skewers, { ...skewers, upgrades: ['skewers'] })).toBe(false)
  })

  it('are suggested for a dish in the meal, also as leftovers, but not archived or already in it', () => {
    expect(upgradeSuggestions([item(skewers)], FOODS).map((f) => f.id)).toEqual(['tortilla'])
    expect(
      upgradeSuggestions([item(skewers, { leftoverFrom: '2026-12-13' })], FOODS).map((f) => f.id),
    ).toEqual(['tortilla'])
    expect(upgradeSuggestions([item(skewers), item(tortilla)], FOODS)).toEqual([])
    expect(upgradeSuggestions([item(rice)], FOODS)).toEqual([])
  })

  it('come from freshly cooked dishes only, for the recommendation', () => {
    expect([...freshUpgradeIds([item(skewers)], FOODS)]).toEqual(['tortilla', 'cheese'])
    expect(freshUpgradeIds([item(skewers, { leftoverFrom: '2026-12-13' })], FOODS).size).toBe(0)
  })

  it('show right after their dish, before a sauce', () => {
    const arranged = arrangeMeal([item(pesto), item(salad), item(tortilla), item(skewers)], FOODS)
    expect(arranged.map((a) => [a.item.foodId, a.joined])).toEqual([
      ['salad', false],
      ['skewers', false],
      ['tortilla', true],
      ['pesto', true],
    ])
  })

  it('do not lose items when two dishes list each other', () => {
    const a = food('a', { upgrades: ['b'] })
    const b = food('b', { upgrades: ['a'] })
    const arranged = arrangeMeal([item(a), item(b)], [a, b])
    expect(arranged.map((x) => [x.item.foodId, x.joined])).toEqual([
      ['b', false],
      ['a', true],
    ])
  })
})

describe('upgrades in recommendations', () => {
  const template = DEFAULT_MEAL_TEMPLATES.dinner
  const base = {
    foods: [skewers, tortilla, rice, salad],
    mealType: 'dinner' as const,
    date: '2026-12-13',
    template,
    usage: new Map(),
    diners: 2,
  }

  it('fill the slot of their kind next to a freshly cooked dish', () => {
    // הטורטיה מקבלת פי 4, ולכן נבחרת ברוב הפעמים
    let withTortilla = 0
    for (let seed = 1; seed <= 200; seed++) {
      const meal = recommendMeal({ ...base, rng: seededRng(seed), locked: [item(skewers)] })
      if (meal.some((i) => i.foodId === 'tortilla')) withTortilla++
      // ממלאת את משבצת הפחמימה: לא נוספים גם אורז וגם טורטיה
      expect(meal.filter((i) => i.categories.includes('carb'))).toHaveLength(1)
    }
    expect(withTortilla).toBeGreaterThan(140)
  })

  it('are not preferred next to leftovers of the dish', () => {
    let withTortilla = 0
    for (let seed = 1; seed <= 200; seed++) {
      const meal = recommendMeal({
        ...base,
        rng: seededRng(seed),
        locked: [item(skewers, { leftoverFrom: '2026-12-12' })],
      })
      if (meal.some((i) => i.foodId === 'tortilla')) withTortilla++
    }
    // בלי שדרוג היא לא מתאימה לערב בכלל
    expect(withTortilla).toBe(0)
  })

  it('come with the first evening, and the leftovers the next evening come alone', () => {
    // שיפודים בלבד בחלבון, כדי שייבחרו בערב הראשון
    const plan = recommendMany(
      [
        { date: '2026-12-13', mealType: 'dinner' },
        { date: '2026-12-14', mealType: 'dinner' },
      ],
      {
        foods: [skewers, tortilla, rice, salad],
        templates: undefined,
        usage: new Map(),
        diners: 2,
        rng: seededRng(7),
      },
    )
    const first = plan.get('2026-12-13:dinner') ?? []
    const second = plan.get('2026-12-14:dinner') ?? []
    expect(first.map((i) => i.foodId)).toEqual(['skewers', 'tortilla', 'salad'])
    expect(second.find((i) => i.foodId === 'skewers')?.leftoverFrom).toBe('2026-12-13')
    expect(second.some((i) => i.foodId === 'tortilla')).toBe(false)
  })
})

describe('foods that are only upgrades (v2.16.0)', () => {
  const wrap = food('wrap', { mealTypes: [], upgradeOnly: true })
  const dish = food('dish', { categories: ['protein'], upgrades: ['wrap'] })
  const base = {
    foods: [dish, wrap, rice, salad],
    mealType: 'dinner' as const,
    date: '2026-12-13',
    template: DEFAULT_MEAL_TEMPLATES.dinner,
    usage: new Map(),
    diners: 2,
  }

  it('are never recommended alone, only next to their dish', () => {
    let withWrap = 0
    for (let seed = 1; seed <= 100; seed++) {
      const alone = recommendMeal({ ...base, foods: [wrap, rice, salad], rng: seededRng(seed) })
      expect(alone.some((i) => i.foodId === 'wrap')).toBe(false)
      const meal = recommendMeal({ ...base, rng: seededRng(seed), locked: [item(dish)] })
      if (meal.some((i) => i.foodId === 'wrap')) withWrap++
    }
    expect(withWrap).toBeGreaterThan(60)
  })

  it('are suggested in the meal editor next to their dish', () => {
    expect(upgradeSuggestions([item(dish)], base.foods).map((f) => f.id)).toEqual(['wrap'])
  })

  it('go through export and import without meals', () => {
    expect(
      sanitizeFood({ name: 'wrap', categories: ['carb'], mealTypes: [], upgradeOnly: true }),
    ).toEqual({
      name: 'wrap',
      categories: ['carb'],
      mealTypes: [],
      upgradeOnly: true,
    })
    expect(sanitizeFood({ name: 'wrap', categories: ['carb'], mealTypes: [] })).toBeUndefined()
  })
})
