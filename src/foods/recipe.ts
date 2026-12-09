/**
 * מקור המתכון של מאכל (DESIGN §4.3, v1.4.0): ספר ועמוד, אפליקציה, קישור לאתר או
 * הערה חופשית. פונקציות טהורות.
 */
import type { RecipeSource } from '../data/types'

export const RECIPE_KINDS = ['book', 'app', 'link', 'note'] as const

export const RECIPE_LIMITS = { title: 100, page: 20, url: 500, note: 300 } as const

function text(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed && trimmed.length <= max ? trimmed : undefined
}

/** רק http ו-https, כדי שקישור לא יריץ קוד */
export function safeUrl(value: unknown): string | undefined {
  const url = text(value, RECIPE_LIMITS.url)
  if (!url) return undefined
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : undefined
  } catch {
    return undefined
  }
}

/** מנקה מקור מתכון מקלט או מקובץ. מחזיר undefined אם אין בו כלום שימושי. */
export function sanitizeRecipe(raw: unknown): RecipeSource | undefined {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined
  const r = raw as Record<string, unknown>
  const kind = RECIPE_KINDS.find((k) => k === r.kind)
  if (!kind) return undefined
  const recipe: RecipeSource = { kind }
  const title = text(r.title, RECIPE_LIMITS.title)
  const page = text(r.page, RECIPE_LIMITS.page)
  const url = safeUrl(r.url)
  const note = text(r.note, RECIPE_LIMITS.note)
  if (title && (kind === 'book' || kind === 'app')) recipe.title = title
  if (page && kind === 'book') recipe.page = page
  if (url && (kind === 'link' || kind === 'app')) recipe.url = url
  if (note) recipe.note = note
  // צריך לפחות פרט אחד מעבר לסוג
  return recipe.title || recipe.url || recipe.note ? recipe : undefined
}
