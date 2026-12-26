import { describe, expect, it } from 'vitest'
import type { FoodWithId } from '../data/foods'
import {
  DEFAULT_SETTINGS,
  dinersFor,
  type Food,
  type MealItem,
  type PlannerSettings,
} from '../data/types'
import {
  addDiner,
  defaultEaters,
  eatersFields,
  eatersOf,
  guestsLeftOut,
  leftOut,
  likedByAll,
  reassignSplits,
  removeDiner,
  setDefaultGuests,
  setItemEaters,
  toggleDinerMeal,
  withKnownLikes,
} from './diners'
import { eatersLabel, itemForLabel, leftOutNames } from './labels'
import { assignSplit, chooseSplit } from './split'

const counts: PlannerSettings = { ...DEFAULT_SETTINGS, mealDiners: { lunch: 2, dinner: 3 } }
const DINERS = [
  { id: 'a', name: 'גיא', meals: ['lunch' as const, 'dinner' as const] },
  { id: 'b', name: 'דנה', meals: ['dinner' as const] },
]
const named: PlannerSettings = { ...counts, diners: DINERS, mealDiners: { lunch: 1, dinner: 3 } }
const food = (id: string, extra: Partial<Food> = {}) =>
  ({ id, name: id, categories: ['protein'], mealTypes: ['dinner'], ...extra }) as FoodWithId

describe('the diner list', () => {
  it('keeps the saved counts while names replace them', () => {
    let s = { ...counts, ...addDiner(counts, 'a', 'גיא') }
    expect(dinersFor(s, 'lunch')).toBe(2)
    expect(defaultEaters(s, 'dinner')).toEqual({ ids: ['a'], guests: 2 })
    s = { ...s, ...addDiner(s, 'b', 'דנה') }
    // בוקר בלי מספר משלו: לפי המספר הכללי הישן
    expect(defaultEaters(s, 'breakfast')).toEqual({ ids: ['a', 'b'], guests: 0 })
    s = { ...s, ...addDiner(s, 'c', 'נועה') }
    expect(dinersFor(s, 'lunch')).toBe(3)
    expect(defaultEaters(s, 'dinner')).toEqual({ ids: ['a', 'b', 'c'], guests: 0 })
  })

  it('changes who eats each meal by default, down to nobody', () => {
    let s = { ...named, ...toggleDinerMeal(named, 'a', 'lunch') }
    expect(dinersFor(s, 'lunch')).toBe(0)
    expect(s.mealDiners).not.toHaveProperty('lunch')
    s = { ...s, ...setDefaultGuests(s, 'lunch', 2) }
    expect(defaultEaters(s, 'lunch')).toEqual({ ids: [], guests: 2 })
  })

  it('goes back to plain counts when the list empties', () => {
    let s = { ...named, ...removeDiner(named, 'a') }
    expect(defaultEaters(s, 'dinner')).toEqual({ ids: ['b'], guests: 1 })
    s = { ...s, ...removeDiner(s, 'b') }
    expect(dinersFor(s, 'dinner')).toBe(2)
    expect(dinersFor(s, 'lunch')).toBe(1)
  })
})

describe('who eats a meal', () => {
  it('reads meals saved with only a count', () => {
    expect(eatersOf({ diners: 3 }, named, 'dinner')).toEqual({ ids: ['a', 'b'], guests: 1 })
    expect(eatersOf({ diners: 5 }, named, 'dinner')).toEqual({ ids: [], guests: 5 })
    expect(eatersOf({ diners: 5 }, counts, 'dinner')).toEqual({ ids: [], guests: 5 })
  })

  it('keeps a removed diner in the count, without a name', () => {
    expect(eatersOf({ diners: 2, dinerIds: ['a', 'gone'] }, named, 'dinner')).toEqual({
      ids: ['a'],
      guests: 1,
    })
  })

  it('saves names only for a board with a list, and at least one diner', () => {
    expect(eatersFields({ ids: ['a'], guests: 1 }, named)).toEqual({ diners: 2, dinerIds: ['a'] })
    expect(eatersFields({ ids: [], guests: 0 }, named)).toEqual({ diners: 1, dinerIds: [] })
    expect(eatersFields({ ids: [], guests: 4 }, counts)).toEqual({ diners: 4 })
  })

  it('labels', () => {
    expect(eatersLabel({ ids: ['a'], guests: 2 }, DINERS)).toBe('גיא +2')
    expect(eatersLabel({ ids: ['a', 'b'], guests: 0 }, DINERS)).toBe('כולם')
    expect(eatersLabel({ ids: [], guests: 4 }, DINERS)).toBe('4 סועדים')
    expect(itemForLabel({ dinerIds: ['b'], guests: 1 }, DINERS)).toBe('לדנה, אורח')
    expect(itemForLabel({}, DINERS)).toBeUndefined()
  })
})

describe('likes', () => {
  it('suits everyone when nobody is marked, or only removed diners', () => {
    expect(likedByAll(food('x'), ['a', 'b'])).toBe(true)
    expect(likedByAll(food('x', { likedBy: ['a'] }), ['a', 'b'])).toBe(false)
    const [gone, partly] = withKnownLikes(
      [food('x', { likedBy: ['gone'] }), food('y', { likedBy: ['a', 'gone'] })],
      named,
    )
    expect(gone.likedBy).toBeUndefined()
    expect(partly.likedBy).toEqual(['a'])
  })
})

describe('a dish split between diners', () => {
  const item = (id: string, dinerIds: string[], extra: Partial<MealItem> = {}): MealItem => ({
    foodId: id,
    name: id,
    categories: ['protein'],
    servings: dinerIds.length,
    dinerIds,
    ...extra,
  })
  const foods = new Map(
    [food('meat', { likedBy: ['a', 'c'] }), food('tofu', { likedBy: ['b'] })].map((f) => [f.id, f]),
  )

  it('chooses as few dishes as possible that cover everyone', () => {
    const option = (value: string, likedBy: string[]) => ({ value, likedBy, weight: 1 })
    const options = [option('x', ['a']), option('y', ['b', 'c']), option('z', ['c'])]
    const pick = (allowed: (v: string[]) => boolean) =>
      chooseSplit(options, ['a', 'b', 'c'], [2, 3], allowed, () => 0.5)?.map((o) => o.value)
    expect(pick(() => true)).toEqual(['x', 'y'])
    expect(pick(() => false)).toBeUndefined()
    expect(
      chooseSplit(options.slice(0, 1), ['a', 'b'], [2, 3], () => true, Math.random),
    ).toBeUndefined()
  })

  it('gives everyone one dish, and the guests the bigger one', () => {
    expect(
      assignSplit(
        [
          ['a', 'c'],
          ['b', 'c', 'd'],
        ],
        ['a', 'b', 'c', 'd'],
        2,
      ),
    ).toEqual([
      { ids: ['a'], guests: 0 },
      { ids: ['b', 'c', 'd'], guests: 2 },
    ])
  })

  it('follows changes in who eats', () => {
    const items = [item('meat', ['a']), item('tofu', ['b'])]
    const before = { ids: ['a', 'b'], guests: 0 }
    const joined = reassignSplits(items, before, { ids: ['a', 'b', 'c'], guests: 1 }, foods)
    expect(joined.map((i) => [i.dinerIds, i.guests, i.servings])).toEqual([
      [['a', 'c'], 1, 3],
      [['b'], undefined, 1],
    ])
    // מי שיצא: המאכל שהיה רק בשבילו יורד
    expect(reassignSplits(items, before, { ids: ['a'], guests: 0 }, foods)).toEqual([items[0]])
  })

  it('finds diners without a dish, and undoes a split', () => {
    expect(leftOut([item('meat', ['a'])], ['a', 'b'])).toEqual(['b'])
    expect(leftOut([item('meat', ['a']), item('tofu', ['b'])], ['a', 'b'])).toEqual([])
    // גם אורח שנשאר בלי מאכל
    const split = [item('meat', ['a']), item('tofu', ['b'])]
    expect(guestsLeftOut(split, 1)).toBe(1)
    expect(guestsLeftOut([split[0], { ...split[1], guests: 1 }], 1)).toBe(0)
    expect(guestsLeftOut([{ ...split[0], dinerIds: undefined }], 2)).toBe(0)
    expect(leftOutNames([split[0]], { ids: ['a', 'b'], guests: 1 }, DINERS)).toHaveLength(2)
    const meal = { ids: ['a', 'b'], guests: 0 }
    const whole = setItemEaters(item('meat', ['a']), meal, meal)
    expect(whole.dinerIds).toBeUndefined()
    expect(whole.servings).toBe(2)
  })
})
