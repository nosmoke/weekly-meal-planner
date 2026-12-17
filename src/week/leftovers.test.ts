import { describe, expect, it } from 'vitest'
import type { FoodWithId } from '../data/foods'
import type { Day, MealEntry } from '../data/types'
import {
  defaultServings,
  leftoverItem,
  leftoversFor,
  missingServings,
  plannedServings,
} from './leftovers'

const food = (id: string, yieldServings?: number) =>
  ({
    id,
    name: id,
    categories: ['protein'],
    mealTypes: ['lunch', 'dinner'],
    yieldServings,
  }) as FoodWithId
const foods = [food('stew', 6), food('salad')]
const meal = (items: MealEntry['items'], diners = 2): MealEntry => ({
  items,
  diners,
  source: 'manual',
})
const day = (date: string, meals: Day['meals']) => ({ date, meals }) as Day

describe('leftoversFor', () => {
  it('offers what is left from a big batch for the next two days', () => {
    const days = [
      day('2026-12-06', {
        dinner: meal([{ foodId: 'stew', name: 'stew', categories: ['protein'] }]),
      }),
    ]
    const next = leftoversFor({ date: '2026-12-07', mealType: 'lunch' }, days, foods)
    expect(next).toEqual([
      { foodId: 'stew', name: 'stew', categories: ['protein'], from: '2026-12-06', servings: 4 },
    ])
    expect(leftoversFor({ date: '2026-12-08', mealType: 'dinner' }, days, foods)).toHaveLength(1)
    expect(leftoversFor({ date: '2026-12-09', mealType: 'dinner' }, days, foods)).toEqual([])
    // לא לפני ההכנה, ולא באותה ארוחה
    expect(leftoversFor({ date: '2026-12-06', mealType: 'lunch' }, days, foods)).toEqual([])
    expect(leftoversFor({ date: '2026-12-06', mealType: 'dinner' }, days, foods)).toEqual([])
  })

  it('offers leftovers only for meals the food fits', () => {
    const days = [
      day('2026-12-06', {
        dinner: meal([{ foodId: 'stew', name: 'stew', categories: ['protein'] }]),
      }),
    ]
    expect(leftoversFor({ date: '2026-12-07', mealType: 'breakfast' }, days, foods)).toEqual([])
    expect(leftoversFor({ date: '2026-12-07', mealType: 'lunch' }, days, foods)).toHaveLength(1)
  })

  it('leaves what was prepared beyond the diners', () => {
    const days = [
      day('2026-12-06', {
        dinner: meal([
          // מנות = כמה מכינים: 5 לשני סועדים משאירות 3
          { foodId: 'stew', name: 'stew', categories: ['protein'], servings: 5 },
          // בלי מנות ובלי כמות למאכל: בדיוק לסועדים
          { foodId: 'salad', name: 'salad', categories: ['vegetable'] },
        ]),
      }),
    ]
    expect(leftoversFor({ date: '2026-12-07', mealType: 'dinner' }, days, foods)).toEqual([
      expect.objectContaining({ foodId: 'stew', servings: 3 }),
    ])
  })

  it('offers leftovers from extra servings typed by hand, even without a yield', () => {
    const days = [
      day('2026-12-06', {
        dinner: meal([{ foodId: 'salad', name: 'salad', categories: ['vegetable'], servings: 4 }]),
      }),
    ]
    expect(leftoversFor({ date: '2026-12-07', mealType: 'lunch' }, days, foods)).toEqual([
      expect.objectContaining({ foodId: 'salad', servings: 2 }),
    ])
    // פחות מהסועדים: אין שאריות
    const short = [
      day('2026-12-06', {
        dinner: meal([{ foodId: 'stew', name: 'stew', categories: ['protein'], servings: 1 }]),
      }),
    ]
    expect(leftoversFor({ date: '2026-12-07', mealType: 'lunch' }, short, foods)).toEqual([])
  })

  it('subtracts leftovers already eaten, but not by the meal being edited', () => {
    const eaten = {
      foodId: 'stew',
      name: 'stew',
      categories: ['protein' as const],
      leftoverFrom: '2026-12-06',
    }
    const days = [
      day('2026-12-06', {
        dinner: meal([{ foodId: 'stew', name: 'stew', categories: ['protein'] }]),
      }),
      day('2026-12-07', { lunch: meal([eaten]), dinner: meal([eaten]) }),
    ]
    expect(leftoversFor({ date: '2026-12-08', mealType: 'lunch' }, days, foods)).toEqual([])
    // עורכים את ארוחת הערב ומסירים ממנה את השאריות: שתי מנות חוזרות
    const editing = leftoversFor({ date: '2026-12-07', mealType: 'dinner' }, days, foods, [])
    expect(editing[0].servings).toBe(2)
  })
})

describe('leftoverItem', () => {
  it('takes up to the diners and marks the source', () => {
    const left = {
      foodId: 'stew',
      name: 'stew',
      categories: ['protein' as const],
      from: '2026-12-06',
      servings: 4,
    }
    expect(leftoverItem(left, 3)).toMatchObject({ servings: 3, leftoverFrom: '2026-12-06' })
    expect(leftoverItem({ ...left, servings: 1 }, 3).servings).toBe(1)
  })
})

describe('servings', () => {
  it('defaults to what the food yields, otherwise the diners', () => {
    expect(defaultServings({ yieldServings: 6 }, 3)).toBe(6)
    expect(defaultServings({}, 3)).toBe(3)
    expect(defaultServings(undefined, 3)).toBe(3)
  })

  it('defaults to the missing servings of the type, unless the food yields more', () => {
    expect(defaultServings({}, 4, 1)).toBe(1)
    expect(defaultServings(undefined, 4, 1)).toBe(1)
    expect(defaultServings({ yieldServings: 6 }, 4, 1)).toBe(6)
  })

  it('counts the servings missing from a type in the meal', () => {
    const items = [
      { categories: ['protein'], servings: 1 },
      { categories: ['carb'], servings: 4 },
      { categories: ['protein', 'veg'], servings: 2 },
    ]
    // חלבון: 3 מתוך 4
    expect(missingServings(['protein'], items, 4)).toBe(1)
    // ירק: 2 מתוך 4
    expect(missingServings(['veg'], items, 4)).toBe(2)
    // מאכל עם שני סוגים: הסוג המכוסה ביותר קובע
    expect(missingServings(['veg', 'protein'], items, 4)).toBe(1)
    // אין מהסוג, או שכבר יש מספיק: אין מחסור חלקי
    expect(missingServings(['fruit'], items, 4)).toBeUndefined()
    expect(missingServings(['carb'], items, 4)).toBeUndefined()
    expect(missingServings(['protein'], [], 4)).toBeUndefined()
  })

  it('reads what a saved item prepares', () => {
    expect(plannedServings({ servings: 2 }, { yieldServings: 6 }, 3)).toBe(2)
    expect(plannedServings({}, { yieldServings: 6 }, 3)).toBe(6)
    expect(plannedServings({}, undefined, 3)).toBe(3)
  })
})
