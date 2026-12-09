import { gzipSync, strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import {
  classifyRecipes,
  defaultMapping,
  guessCategory,
  NO_CATEGORY,
  parsePaprikaArchive,
  toFood,
  toPaprikaRecipe,
} from './paprika'

function archive(recipes: unknown[]): Uint8Array {
  return zipSync(
    Object.fromEntries(
      recipes.map((r, i) => [`r${i}.paprikarecipe`, gzipSync(strToU8(JSON.stringify(r)))]),
    ),
  )
}

const stew = {
  uid: 'A1',
  name: 'תבשיל עוף',
  categories: ['עוף', 'ערב'],
  source_url: 'https://example.com/stew',
  servings: '6 מנות',
  ingredients: 'עוף',
}

describe('parsePaprikaArchive', () => {
  it('reads each gzipped recipe in the zip', () => {
    const result = parsePaprikaArchive(archive([stew, { uid: 'B2', name: 'סלט' }, { name: '' }]))
    expect(result).toMatchObject({ ok: true, skipped: 1 })
    if (!result.ok) return
    expect(result.recipes[0]).toEqual({
      uid: 'A1',
      name: 'תבשיל עוף',
      categories: ['עוף', 'ערב'],
      sourceUrl: 'https://example.com/stew',
      servings: 6,
    })
  })

  it('rejects files that are not a Paprika export', () => {
    expect(parsePaprikaArchive(strToU8('hello'))).toEqual({ ok: false, reason: 'notZip' })
    expect(parsePaprikaArchive(zipSync({ 'x.txt': strToU8('x') }))).toEqual({
      ok: false,
      reason: 'empty',
    })
  })
})

describe('toPaprikaRecipe', () => {
  it('drops unsafe links and odd servings', () => {
    const r = toPaprikaRecipe({
      uid: 'X',
      name: 'a',
      source_url: 'javascript:alert(1)',
      servings: 'הרבה',
    })
    expect(r).toEqual({ uid: 'X', name: 'a', categories: [] })
  })
})

describe('mapping and foods', () => {
  it('guesses our category from the Paprika one', () => {
    expect(guessCategory('עוף')).toBe('protein')
    expect(guessCategory('Pasta')).toBe('carb')
    expect(guessCategory('סלטים')).toBe('vegetable')
    expect(guessCategory('קינוחים')).toBe('other')
  })

  it('maps categories, keeps the link and the Paprika id', () => {
    const recipe = toPaprikaRecipe(stew)!
    const mapping = defaultMapping([recipe, toPaprikaRecipe({ uid: 'C', name: 'c' })!])
    expect(mapping).toEqual({ עוף: 'protein', ערב: 'other', [NO_CATEGORY]: 'other' })
    expect(toFood(recipe, mapping, ['dinner'])).toEqual({
      name: 'תבשיל עוף',
      categories: ['protein', 'other'],
      mealTypes: ['dinner'],
      yieldServings: 6,
      recipe: { kind: 'link', url: 'https://example.com/stew' },
      external: { source: 'paprika', id: 'A1', url: 'https://example.com/stew' },
    })
  })

  it('knows what was imported before, by the Paprika id', () => {
    const a = toPaprikaRecipe(stew)!
    const b = toPaprikaRecipe({ uid: 'B', name: 'פסטה' })!
    const c = toPaprikaRecipe({ uid: 'C', name: 'חדש' })!
    const result = classifyRecipes(
      [{ name: 'שם אחר', external: { source: 'paprika', id: 'A1' } }, { name: 'פסטה' }],
      [a, b, c, a],
    )
    expect(result.map((r) => r.status)).toEqual(['imported', 'sameName', 'new'])
  })
})
