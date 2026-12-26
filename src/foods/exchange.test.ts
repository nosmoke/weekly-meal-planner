import { describe, expect, it } from 'vitest'
import {
  normalizeName,
  parseImportFile,
  planImport,
  sanitizeFood,
  toExportFile,
  toFoodFields,
} from './exchange'
import { SEED_FOODS } from './seed'

describe('toExportFile and parseImportFile', () => {
  it('round-trips foods without system fields or the old kosher mark', () => {
    const file = toExportFile(
      [
        {
          name: 'אורז',
          categories: ['carb'],
          mealTypes: ['lunch'],
          favorite: true,
          kosherType: 'parve',
          updatedBy: 'u1',
        },
      ],
      'הבית',
      new Date('2026-12-08T10:00:00Z'),
    )
    expect(file.foods).toEqual([
      { name: 'אורז', categories: ['carb'], mealTypes: ['lunch'], favorite: true },
    ])
    const parsed = parseImportFile(JSON.stringify(file))
    expect(parsed).toEqual({ ok: true, foods: file.foods, skipped: 0 })
  })

  it('rejects files that are not exports', () => {
    expect(parseImportFile('not json')).toEqual({ ok: false, reason: 'invalidJson' })
    expect(parseImportFile('{"foods": []}')).toEqual({ ok: false, reason: 'wrongFormat' })
    expect(
      parseImportFile('{"format":"weekly-meal-planner/foods","version":99,"foods":[]}'),
    ).toEqual({ ok: false, reason: 'newerVersion' })
  })

  it('skips invalid foods and counts them', () => {
    const text = JSON.stringify({
      format: 'weekly-meal-planner/foods',
      version: 1,
      foods: [
        { name: 'טוב', categories: ['protein'], mealTypes: ['dinner'] },
        { name: '', categories: ['protein'], mealTypes: ['dinner'] },
        { name: 'בלי קטגוריה', categories: ['candy'], mealTypes: ['dinner'] },
      ],
    })
    const parsed = parseImportFile(text)
    expect(parsed.ok && parsed.foods.map((f) => f.name)).toEqual(['טוב'])
    expect(parsed.ok && parsed.skipped).toBe(2)
  })
})

describe('sanitizeFood', () => {
  it('drops unknown values and fields', () => {
    expect(
      sanitizeFood({
        name: '  עוף   בתנור ',
        categories: ['protein', 'candy', 'protein'],
        mealTypes: ['dinner'],
        kosherType: 'meat',
        price: 5,
      }),
    ).toEqual({ name: 'עוף בתנור', categories: ['protein'], mealTypes: ['dinner'] })
  })

  it('keeps meat only on a protein (v2.19.0)', () => {
    const base = { name: 'קציצות', mealTypes: ['dinner'], meat: true }
    expect(sanitizeFood({ ...base, categories: ['protein'] })?.meat).toBe(true)
    expect(sanitizeFood({ ...base, categories: ['carb'] })?.meat).toBeUndefined()
    expect(sanitizeFood({ ...base, categories: ['protein'], meat: 'yes' })?.meat).toBeUndefined()
  })

  it('keeps the carb size only on a carb, and valid days (v2.20.0)', () => {
    const base = { name: 'אורז', mealTypes: ['dinner'], carbSize: 'large', allowedDays: [6, 5] }
    const carb = sanitizeFood({ ...base, categories: ['carb'] })!
    expect(carb).toMatchObject({ carbSize: 'large', allowedDays: [5, 6] })
    const salad = sanitizeFood({
      name: 'סלט',
      categories: ['vegetable'],
      mealTypes: ['lunch', 'dinner'],
      prepMeals: ['dinner', 'breakfast'],
    })!
    expect(salad.prepMeals).toEqual(['dinner'])
    expect(toFoodFields(salad)).toEqual(salad)
    // עובר גם בייצוא
    expect(toFoodFields(carb)).toEqual(carb)
    expect(sanitizeFood({ ...base, categories: ['protein'] })?.carbSize).toBeUndefined()
    const bad = sanitizeFood({ ...base, categories: ['carb'], carbSize: 'xl', allowedDays: [9] })!
    expect(bad.carbSize).toBeUndefined()
    expect(bad.allowedDays).toBeUndefined()
  })
<<<<<<< HEAD
})

describe('weekly maximum in a file (v2.23.0)', () => {
  it('goes through export and import, and a bad value is dropped', () => {
    const base = { name: 'ביצה', categories: ['protein'], mealTypes: ['breakfast'] }
    const egg = sanitizeFood({ ...base, maxPerWeek: 3 })!
    expect(egg.maxPerWeek).toBe(3)
    expect(toFoodFields(egg)).toEqual(egg)
    expect(sanitizeFood({ ...base, maxPerWeek: 0 })).not.toHaveProperty('maxPerWeek')
  })
=======
>>>>>>> origin/main
})

describe('planImport', () => {
  it('splits new foods from duplicates by normalized name', () => {
    const plan = planImport(
      [{ id: 'f1', name: 'אורז' }],
      [
        { name: ' אורז ', categories: ['carb'], mealTypes: ['lunch'] },
        { name: 'פסטה', categories: ['carb'], mealTypes: ['lunch'] },
        { name: 'פסטה', categories: ['carb'], mealTypes: ['dinner'] },
      ],
    )
    expect(plan.duplicates.map((d) => d.existingId)).toEqual(['f1'])
    expect(plan.fresh.map((f) => f.name)).toEqual(['פסטה'])
  })

  it('normalizes case and spaces', () => {
    expect(normalizeName('  Pasta   Bolognese ')).toBe('pasta bolognese')
  })
})

describe('SEED_FOODS', () => {
  it('is valid and has unique names', () => {
    for (const food of SEED_FOODS) expect(sanitizeFood(food)).toEqual(food)
    const names = SEED_FOODS.map((f) => normalizeName(f.name))
    expect(new Set(names).size).toBe(names.length)
  })
})
