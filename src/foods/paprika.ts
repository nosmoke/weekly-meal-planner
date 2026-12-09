/**
 * ייבוא מתכונים מפפריקה (Paprika Recipe Manager, DESIGN §4.3, v1.4.0). קובץ הייצוא
 * `.paprikarecipes` הוא ZIP, ובו קובץ `.paprikarecipe` לכל מתכון: JSON דחוס ב-gzip.
 * הכול קורה בדפדפן, והפונקציות כאן טהורות.
 */
import { gunzipSync, strFromU8, unzipSync } from 'fflate'
import type { Category, MealType, RecipeSource } from '../data/types'
import type { FoodFields } from './exchange'
import { normalizeName } from './exchange'
import { safeUrl } from './recipe'

export type PaprikaRecipe = {
  uid: string
  name: string
  categories: string[]
  sourceUrl?: string
  source?: string
  /** מספר המנות, אם הוא מספר שלם בין 1 ל-50 */
  servings?: number
}

/** מפתח לקטגוריה ריקה בפפריקה */
export const NO_CATEGORY = ''

const MAX_RECIPES = 2000

function firstNumber(value: unknown): number | undefined {
  if (typeof value === 'number') return value
  if (typeof value !== 'string') return undefined
  const match = value.match(/\d+/)
  return match ? Number(match[0]) : undefined
}

export function toPaprikaRecipe(raw: unknown): PaprikaRecipe | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const r = raw as Record<string, unknown>
  const name = typeof r.name === 'string' ? r.name.trim().replace(/\s+/g, ' ') : ''
  const uid = typeof r.uid === 'string' ? r.uid.trim() : ''
  if (!name || name.length > 100 || !uid || uid.length > 100) return undefined
  const categories = Array.isArray(r.categories)
    ? [
        ...new Set(
          r.categories
            .map((c) => (typeof c === 'string' ? c : (c as { name?: unknown })?.name))
            .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
            .map((c) => c.trim()),
        ),
      ]
    : []
  const recipe: PaprikaRecipe = { uid, name, categories }
  const url = safeUrl(r.source_url)
  if (url) recipe.sourceUrl = url
  if (typeof r.source === 'string' && r.source.trim()) recipe.source = r.source.trim().slice(0, 100)
  const servings = firstNumber(r.servings)
  if (servings && Number.isInteger(servings) && servings >= 1 && servings <= 50) {
    recipe.servings = servings
  }
  return recipe
}

export type PaprikaParseResult =
  | { ok: true; recipes: PaprikaRecipe[]; skipped: number }
  | { ok: false; reason: 'notZip' | 'empty' }

/** קורא את קובץ הייצוא. קבצים פגומים בתוכו נספרים כמדולגים. */
export function parsePaprikaArchive(bytes: Uint8Array): PaprikaParseResult {
  let files: Record<string, Uint8Array>
  try {
    files = unzipSync(bytes, {
      filter: (f) => f.name.toLowerCase().endsWith('.paprikarecipe'),
    })
  } catch {
    return { ok: false, reason: 'notZip' }
  }
  const entries = Object.values(files).slice(0, MAX_RECIPES)
  if (entries.length === 0) return { ok: false, reason: 'empty' }
  const recipes: PaprikaRecipe[] = []
  let skipped = 0
  for (const data of entries) {
    try {
      const recipe = toPaprikaRecipe(JSON.parse(strFromU8(gunzipSync(data))))
      if (recipe) recipes.push(recipe)
      else skipped++
    } catch {
      skipped++
    }
  }
  return { ok: true, recipes, skipped }
}

/** ניחוש ראשוני של הקטגוריה שלנו לפי שם הקטגוריה בפפריקה. המשתמש יכול לשנות. */
const GUESSES: [RegExp, Category][] = [
  [
    /עוף|בשר|דג|הודו|בקר|קציצ|chicken|meat|beef|fish|pork|turkey|lamb|protein|טופו|tofu/i,
    'protein',
  ],
  [/פסט|אורז|פתית|תפו"?א|תפוח אדמה|לחם|מאפ|pasta|rice|bread|potato|grain|noodle/i, 'carb'],
  [/סלט|ירק|salad|vegetable|veggie|soup|מרק/i, 'vegetable'],
  [/פרי|פירות|fruit/i, 'fruit'],
  [/חלב|גבינ|dairy|cheese/i, 'dairy'],
]

export function guessCategory(paprikaCategory: string): Category {
  for (const [pattern, category] of GUESSES) if (pattern.test(paprikaCategory)) return category
  return 'other'
}

export type CategoryMapping = Record<string, Category>

/** כל הקטגוריות של פפריקה בקובץ, עם ניחוש. מתכון בלי קטגוריה נכנס ל-NO_CATEGORY. */
export function defaultMapping(recipes: PaprikaRecipe[]): CategoryMapping {
  const mapping: CategoryMapping = {}
  for (const r of recipes) {
    if (r.categories.length === 0) mapping[NO_CATEGORY] ??= 'other'
    for (const c of r.categories) mapping[c] ??= guessCategory(c)
  }
  return mapping
}

export function toFood(
  recipe: PaprikaRecipe,
  mapping: CategoryMapping,
  mealTypes: MealType[],
): FoodFields {
  const keys = recipe.categories.length > 0 ? recipe.categories : [NO_CATEGORY]
  const categories = [...new Set(keys.map((c) => mapping[c] ?? 'other'))]
  const recipeSource: RecipeSource = recipe.sourceUrl
    ? { kind: 'link', url: recipe.sourceUrl }
    : { kind: 'app', title: 'Paprika', ...(recipe.source ? { note: recipe.source } : {}) }
  return {
    name: recipe.name,
    categories,
    mealTypes,
    ...(recipe.servings ? { yieldServings: recipe.servings } : {}),
    recipe: recipeSource,
    external: {
      source: 'paprika',
      id: recipe.uid,
      ...(recipe.sourceUrl ? { url: recipe.sourceUrl } : {}),
    },
  }
}

export type PaprikaStatus = 'new' | 'imported' | 'sameName'

/**
 * מצב כל מתכון מול המאגר: כבר יובא (לפי ה-uid של פפריקה), יש מאכל באותו שם,
 * או חדש. מתכון שמופיע פעמיים בקובץ נספר פעם אחת.
 */
export function classifyRecipes(
  existing: { name: string; external?: { source: string; id: string } }[],
  recipes: PaprikaRecipe[],
): { recipe: PaprikaRecipe; status: PaprikaStatus }[] {
  const ids = new Set(
    existing.flatMap((f) => (f.external?.source === 'paprika' ? [f.external.id] : [])),
  )
  const names = new Set(existing.map((f) => normalizeName(f.name)))
  const seen = new Set<string>()
  const result: { recipe: PaprikaRecipe; status: PaprikaStatus }[] = []
  for (const recipe of recipes) {
    if (seen.has(recipe.uid)) continue
    seen.add(recipe.uid)
    const status: PaprikaStatus = ids.has(recipe.uid)
      ? 'imported'
      : names.has(normalizeName(recipe.name))
        ? 'sameName'
        : 'new'
    result.push({ recipe, status })
  }
  return result
}
