import { describe, expect, it } from 'vitest'
import type { Category } from '../data/types'
import { EMPTY_FILTER, filterFoods } from './filter'

const foods = [
  { name: 'חזה עוף', categories: ['protein'] as Category[], favorite: true },
  { name: 'אורז', categories: ['carb'] as Category[] },
  { name: 'עוף בתנור', categories: ['protein'] as Category[], archived: true },
]

const names = (list: { name: string }[]) => list.map((f) => f.name)

describe('filterFoods', () => {
  it('hides archived foods by default', () => {
    expect(names(filterFoods(foods, EMPTY_FILTER))).toEqual(['חזה עוף', 'אורז'])
  })

  it('shows only archived foods when asked', () => {
    expect(names(filterFoods(foods, { ...EMPTY_FILTER, showArchived: true }))).toEqual([
      'עוף בתנור',
    ])
  })

  it('filters by search, category and favorites', () => {
    expect(names(filterFoods(foods, { ...EMPTY_FILTER, search: ' עוף' }))).toEqual(['חזה עוף'])
    expect(names(filterFoods(foods, { ...EMPTY_FILTER, category: 'carb' }))).toEqual(['אורז'])
    expect(names(filterFoods(foods, { ...EMPTY_FILTER, favoritesOnly: true }))).toEqual(['חזה עוף'])
  })
})
