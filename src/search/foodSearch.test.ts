import { describe, expect, it } from 'vitest'
import type { FoodWithId } from '../data/foods'
import type { Food } from '../data/types'
import {
  editDistance,
  matchScore,
  neededCategories,
  normalizeText,
  recentFoods,
  searchFoods,
  skeleton,
} from './foodSearch'

const food = (id: string, name: string, extra: Partial<Food> = {}): FoodWithId =>
  ({ id, name, categories: ['protein'], mealTypes: ['lunch', 'dinner'], ...extra }) as FoodWithId

const FOODS = [
  food('schnitzel', 'שניצל'),
  food('salmon', 'סלמון בתנור'),
  food('rice', 'אורז לבן', { categories: ['carb'] }),
  food('spaghetti', 'ספגטי ברוטב', { categories: ['carb'] }),
  food('salad', 'סלט ירקות', { categories: ['vegetable'] }),
  food('omelet', 'חביתה', { mealTypes: ['breakfast', 'dinner'] }),
  food('old', 'מאכל בארכיון', { archived: true }),
]

describe('normalizing Hebrew', () => {
  it('drops niqqud, final letters, and spelling differences', () => {
    expect(normalizeText('  שָׁלוֹם  עולם! ')).toBe('שלומ עולמ')
    expect(skeleton('חביתה')).toBe(skeleton('חבתה'))
    expect(skeleton('קישואים')).toBe(skeleton('קשואם'))
  })

  it('measures edits with swaps', () => {
    expect(editDistance('שניצל', 'שינצל')).toBe(1)
    expect(editDistance('אורז', 'אורז')).toBe(0)
    expect(editDistance('אורז', 'מרק', 1)).toBe(2)
  })
})

describe('matchScore', () => {
  it('ranks exact, prefix, word, contains, spelling, synonym and typo matches', () => {
    expect(matchScore('אורז', 'אורז')).toBe(100)
    expect(matchScore('אורז לבן', 'אור')).toBe(90)
    expect(matchScore('סלט ירקות', 'ירק')).toBe(80)
    expect(matchScore('חביתה', 'חבתה')).toBe(60)
    expect(matchScore('ספגטי ברוטב', 'פסטה')).toBe(50)
    expect(matchScore('סלמון בתנור', 'דג')).toBe(50)
    expect(matchScore('שניצל', 'שינצל')).toBe(60)
    expect(matchScore('אורז לבן', 'אורט')).toBe(40)
    expect(matchScore('שניצל', 'אורז')).toBe(0)
  })
})

describe('neededCategories', () => {
  it('lists the slots no item covers yet, in template order', () => {
    const template = [
      { categories: ['protein' as const] },
      { categories: ['carb' as const] },
      { categories: ['vegetable' as const] },
    ]
    expect(neededCategories(template, [])).toEqual(['protein', 'carb', 'vegetable'])
    expect(neededCategories(template, [{ categories: ['protein'] }])).toEqual(['carb', 'vegetable'])
  })

  it('counts a food of several types once for each of its types (v2.17.2)', () => {
    const template = [
      { categories: ['protein' as const] },
      { categories: ['carb' as const] },
      { categories: ['vegetable' as const] },
      { categories: ['vegetable' as const] },
    ]
    expect(neededCategories(template, [{ categories: ['protein', 'carb'] }])).toEqual(['vegetable'])
    // סוג אחד מכסה משבצת אחת, גם כשיש שתיים מאותו סוג
    expect(neededCategories(template, [{ categories: ['vegetable', 'protein'] }])).toEqual([
      'carb',
      'vegetable',
    ])
  })
})

describe('searchFoods', () => {
  const base = {
    foods: FOODS,
    mealType: 'dinner' as const,
    excludeIds: [],
    needed: [],
    date: '2026-12-10',
  }

  it('suggests foods that fit the meal before typing, balancing what it still needs', () => {
    const list = searchFoods({ ...base, search: '', needed: ['carb', 'vegetable'] })
    expect(
      list
        .slice(0, 2)
        .map((s) => s.food.id)
        .sort(),
    ).toEqual(['rice', 'spaghetti'])
    expect(list.map((s) => s.food.id)).not.toContain('old')
    // בוקר: רק מה שמתאים לבוקר
    expect(
      searchFoods({ ...base, mealType: 'breakfast', search: '' }).map((s) => s.food.id),
    ).toEqual(['omelet'])
  })

  it('puts what was not eaten for a while first, and says when it was served', () => {
    const usage = new Map([
      ['rice', ['2026-12-09']],
      ['spaghetti', ['2026-12-01']],
    ])
    const list = searchFoods({ ...base, search: '', needed: ['carb'], usage })
    expect(list.map((s) => s.food.id).slice(0, 2)).toEqual(['spaghetti', 'rice'])
    expect(list[0].daysAgo).toBe(9)
    expect(list[1].daysAgo).toBe(1)
  })

  it('filters by a category chip and skips foods already in the meal', () => {
    const list = searchFoods({ ...base, search: '', category: 'carb', excludeIds: ['rice'] })
    expect(list.map((s) => s.food.id)).toEqual(['spaghetti'])
  })

  it('finds foods with typos and synonyms', () => {
    expect(searchFoods({ ...base, search: 'שינצל' })[0].food.id).toBe('schnitzel')
    expect(searchFoods({ ...base, search: 'פסטה' })[0].food.id).toBe('spaghetti')
  })
})

describe('recentFoods', () => {
  it('lists foods served before the date, newest first', () => {
    const usage = new Map([
      ['rice', ['2026-12-03']],
      ['salad', ['2026-12-08', '2026-12-12']],
      ['old', ['2026-12-09']],
    ])
    expect(recentFoods(FOODS, usage, '2026-12-10', []).map((f) => f.id)).toEqual(['salad', 'rice'])
  })
})
