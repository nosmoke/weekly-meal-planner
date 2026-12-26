import { sanitizePrep } from '../prep/prep'
/**
 * ייצוא וייבוא של מאגר מאכלים כקובץ JSON (DESIGN §4.3). פונקציות טהורות, בלי Firestore.
 */
import {
  CARB_SIZES,
  CATEGORIES,
  MEAL_TYPES,
  type Category,
  type Food,
  type MealType,
} from '../data/types'
import { safeUrl, sanitizeRecipe } from './recipe'
import { cleanDays, cleanPrepMeals } from './limits'
<<<<<<< HEAD
import { cleanMaxPerWeek } from './weekLimits'
=======
>>>>>>> origin/main
import { MAX_KEEP_DAYS } from '../week/leftovers'

function sanitizeExternal(raw: unknown): Food['external'] {
  if (typeof raw !== 'object' || raw === null) return undefined
  const r = raw as Record<string, unknown>
  if (r.source !== 'paprika' || typeof r.id !== 'string' || !r.id || r.id.length > 100) {
    return undefined
  }
  const url = safeUrl(r.url)
  return { source: 'paprika', id: r.id, ...(url ? { url } : {}) }
}

/** השדות של מאכל שעוברים בין לוחות, בלי מזהים ושדות מערכת. */
export type FoodFields = Pick<Food, 'name' | 'categories' | 'mealTypes'> &
  Partial<
    Pick<
      Food,
      | 'tags'
      | 'favorite'
      | 'archived'
      | 'yieldServings'
      | 'keepsDays'
      | 'upgradeOnly'
      | 'meat'
      | 'carbSize'
      | 'allowedDays'
      | 'prepMeals'
<<<<<<< HEAD
      | 'maxPerWeek'
=======
>>>>>>> origin/main
      | 'prep'
      | 'recipe'
      | 'external'
    >
  >

export type SeedFood = FoodFields

export const EXPORT_FORMAT = 'weekly-meal-planner/foods'
export const EXPORT_VERSION = 1

export type FoodsExportFile = {
  format: typeof EXPORT_FORMAT
  version: number
  exportedAt: string
  plannerName?: string
  foods: FoodFields[]
}

const FIELD_KEYS = [
  'name',
  'categories',
  'mealTypes',
  'tags',
  'favorite',
  'archived',
  'yieldServings',
  'keepsDays',
  'upgradeOnly',
  'meat',
  'carbSize',
  'allowedDays',
  'prepMeals',
<<<<<<< HEAD
  'maxPerWeek',
=======
>>>>>>> origin/main
  'prep',
  'recipe',
  'external',
] as const

export function toFoodFields(food: Partial<Food>): FoodFields {
  const fields: Record<string, unknown> = {}
  for (const key of FIELD_KEYS) {
    if (food[key] !== undefined) fields[key] = food[key]
  }
  return fields as FoodFields
}

export function toExportFile(
  foods: Partial<Food>[],
  plannerName: string,
  now = new Date(),
): FoodsExportFile {
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: now.toISOString(),
    plannerName,
    foods: foods.map(toFoodFields),
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function uniqueKnown<T extends string>(value: unknown, known: readonly T[]): T[] {
  if (!Array.isArray(value)) return []
  return [...new Set(value.filter((v): v is T => known.includes(v as T)))]
}

/** מנקה מאכל מקובץ חיצוני. מחזיר undefined אם הוא לא תקין. */
export function sanitizeFood(raw: unknown): FoodFields | undefined {
  if (!isPlainObject(raw)) return undefined
  const name = typeof raw.name === 'string' ? raw.name.trim().replace(/\s+/g, ' ') : ''
  if (!name || name.length > 100) return undefined
  const categories = uniqueKnown<Category>(raw.categories, CATEGORIES)
  const mealTypes = uniqueKnown<MealType>(raw.mealTypes, MEAL_TYPES)
  // v2.16.0: מאכל שהוא רק שדרוג בלי ארוחות
  const upgradeOnly = raw.upgradeOnly === true
  if (categories.length === 0 || (mealTypes.length === 0 && !upgradeOnly)) return undefined

  const food: FoodFields = upgradeOnly
    ? { name, categories, mealTypes: [], upgradeOnly: true }
    : { name, categories, mealTypes }
  if (Array.isArray(raw.tags)) {
    const tags = raw.tags.filter((t): t is string => typeof t === 'string' && t.length <= 40)
    if (tags.length) food.tags = tags.slice(0, 20)
  }
  // v2.19.0: חלבון שהוא בשר. רק במאכל מסוג חלבון
  if (raw.meat === true && categories.includes('protein')) food.meat = true
  // v2.20.0: גודל הפחמימה, והימים שמכינים בהם
  const carbSize = CARB_SIZES.find((s) => s === raw.carbSize)
  if (carbSize && categories.includes('carb')) food.carbSize = carbSize
  const allowedDays = cleanDays(raw.allowedDays)
  if (allowedDays) food.allowedDays = allowedDays
  const prepMeals = cleanPrepMeals(raw.prepMeals, food.mealTypes)
  if (prepMeals) food.prepMeals = prepMeals
<<<<<<< HEAD
  // v2.23.0: עד כמה פעמים בשבוע
  const maxPerWeek = cleanMaxPerWeek(raw.maxPerWeek)
  if (maxPerWeek) food.maxPerWeek = maxPerWeek
=======
>>>>>>> origin/main
  if (typeof raw.favorite === 'boolean') food.favorite = raw.favorite
  if (typeof raw.archived === 'boolean') food.archived = raw.archived
  if (
    typeof raw.yieldServings === 'number' &&
    Number.isInteger(raw.yieldServings) &&
    raw.yieldServings >= 1 &&
    raw.yieldServings <= 50
  ) {
    food.yieldServings = raw.yieldServings
  }
  if (
    typeof raw.keepsDays === 'number' &&
    Number.isInteger(raw.keepsDays) &&
    raw.keepsDays >= 0 &&
    raw.keepsDays <= MAX_KEEP_DAYS
  ) {
    food.keepsDays = raw.keepsDays
  }
  const prep = sanitizePrep(raw.prep)
  if (prep) food.prep = prep
  const recipe = sanitizeRecipe(raw.recipe)
  if (recipe) food.recipe = recipe
  const external = sanitizeExternal(raw.external)
  if (external) food.external = external
  return food
}

export type ParseResult =
  | { ok: true; foods: FoodFields[]; skipped: number }
  | { ok: false; reason: 'invalidJson' | 'wrongFormat' | 'newerVersion' }

export function parseImportFile(text: string): ParseResult {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, reason: 'invalidJson' }
  }
  if (!isPlainObject(data) || data.format !== EXPORT_FORMAT || !Array.isArray(data.foods)) {
    return { ok: false, reason: 'wrongFormat' }
  }
  if (typeof data.version !== 'number' || data.version > EXPORT_VERSION) {
    return { ok: false, reason: 'newerVersion' }
  }
  const foods = data.foods.map(sanitizeFood).filter((f): f is FoodFields => f !== undefined)
  return { ok: true, foods, skipped: data.foods.length - foods.length }
}

export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('he')
}

export type ImportPlan = {
  fresh: FoodFields[]
  duplicates: { food: FoodFields; existingId: string }[]
}

/** מפריד בין מאכלים חדשים לכפילויות (לפי שם). כפילות בתוך הקובץ עצמו נספרת פעם אחת. */
export function planImport(
  existing: { id: string; name: string }[],
  incoming: FoodFields[],
): ImportPlan {
  const byName = new Map(existing.map((f) => [normalizeName(f.name), f.id]))
  const seen = new Set<string>()
  const plan: ImportPlan = { fresh: [], duplicates: [] }
  for (const food of incoming) {
    const key = normalizeName(food.name)
    if (seen.has(key)) continue
    seen.add(key)
    const existingId = byName.get(key)
    if (existingId) plan.duplicates.push({ food, existingId })
    else plan.fresh.push(food)
  }
  return plan
}

export type DuplicateMode = 'skip' | 'replace' | 'add'
