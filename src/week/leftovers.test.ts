import { describe, expect, it } from 'vitest'
import type { FoodWithId } from '../data/foods'
import type { Day, MealEntry } from '../data/types'
import { leftoverItem, leftoversFor } from './leftovers'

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

  it('uses explicit servings and ignores foods without a yield', () => {
    const days = [
      day('2026-12-06', {
        dinner: meal([
          { foodId: 'stew', name: 'stew', categories: ['protein'], servings: 5 },
          { foodId: 'salad', name: 'salad', categories: ['vegetable'] },
        ]),
      }),
    ]
    const [left] = leftoversFor({ date: '2026-12-07', mealType: 'dinner' }, days, foods)
    expect(left.servings).toBe(1)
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
