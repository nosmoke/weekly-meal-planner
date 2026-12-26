import type { Day, Food, MealType, PlannerSettings, WeekDay, WeekLimit } from '../data/types'
import { LIMITS } from '../data/types'
import { he } from '../i18n/he'
import { startOfWeek, type ISODate } from '../week/dates'

/**
 * v2.23.0: עד כמה פעמים בשבוע מכינים מאכל, או כמה מאכלים יחד (DESIGN §5.16). זו מגבלה על
 * מה שמכינים, ולכן שאריות לא נספרות ולא מוגבלות. הכול כאן טהור.
 */

/** הגבול העליון למספר הפעמים בשבוע */
export const MAX_PER_WEEK = 20

export function cleanMaxPerWeek(raw: unknown): number | undefined {
  return typeof raw === 'number' && Number.isInteger(raw) && raw >= 1 && raw <= MAX_PER_WEEK
    ? raw
    : undefined
}

export type WeekLimitWithId = WeekLimit & { id: string }

/** המגבלות המשותפות של הלוח, לפי שם. הכללים לא בודקים כל מגבלה, ולכן מדלגים על לא תקינות */
export function weekLimitsOf(settings: Pick<PlannerSettings, 'weekLimits'>): WeekLimitWithId[] {
  return Object.entries(settings.weekLimits ?? {})
    .filter(
      ([, l]) =>
        typeof l?.name === 'string' &&
        cleanMaxPerWeek(l.max) !== undefined &&
        Array.isArray(l.foods),
    )
    .map(([id, l]) => ({ id, ...l }))
    .sort((a, b) => a.name.localeCompare(b.name, 'he'))
}

type MealRef = { date: ISODate; mealType: MealType }

/** מה מכינים: foodId -> הארוחות שמכינים אותו בהן, בלי שאריות */
export type Served = Map<string, MealRef[]>

export function addServed(served: Served, foodId: string, { date, mealType }: MealRef): void {
  served.set(foodId, [...(served.get(foodId) ?? []), { date, mealType }])
}

/** כל מה שמכינים בימים האלה, בלי שאריות */
export function servedIn(days: Iterable<Day>): Served {
  const served: Served = new Map()
  for (const day of days) {
    for (const [mealType, entry] of Object.entries(day.meals)) {
      for (const item of entry?.items ?? []) {
        if (item.foodId && !item.leftoverFrom) {
          addServed(served, item.foodId, { date: day.date, mealType: mealType as MealType })
        }
      }
    }
  }
  return served
}

/** מה שצריך כדי לבדוק את המגבלות: התפריט, יום תחילת השבוע והמגבלות המשותפות */
export type WeekContext = {
  served: Served
  weekStartDay: WeekDay
  limits: readonly WeekLimit[]
}

/** מגבלה שמוצתה: המספר, ושם המגבלה המשותפת (בלי שם: המגבלה של המאכל עצמו) */
export type ReachedLimit = { max: number; count: number; name?: string }

/**
 * המגבלה הראשונה שכבר מוצתה בשאר הארוחות של אותו שבוע, או undefined כשאפשר להכין את
 * המאכל בארוחה הזו. ארוחה עם שני מאכלים מאותה מגבלה נספרת פעם אחת, והארוחה עצמה לא נספרת.
 */
export function reachedWeekLimit(
  food: Pick<Food, 'maxPerWeek'> & { id: string },
  meal: MealRef,
  { served, weekStartDay, limits }: WeekContext,
): ReachedLimit | undefined {
  const rules: { max: number; foods: readonly string[]; name?: string }[] = [
    ...(food.maxPerWeek ? [{ max: food.maxPerWeek, foods: [food.id] }] : []),
    ...limits.filter((l) => l.foods.includes(food.id)),
  ]
  const start = startOfWeek(meal.date, weekStartDay)
  for (const { max, foods, name } of rules) {
    const meals = new Set(
      foods
        .flatMap((id) => served.get(id) ?? [])
        .filter(
          (m) =>
            startOfWeek(m.date, weekStartDay) === start &&
            !(m.date === meal.date && m.mealType === meal.mealType),
        )
        .map((m) => `${m.date}:${m.mealType}`),
    )
    if (meals.size >= max) return { max, count: meals.size, ...(name ? { name } : {}) }
  }
  return undefined
}

/** "כבר 3 פעמים השבוע", ובמגבלה משותפת "ביצה: כבר 3 פעמים השבוע" */
export function reachedLabel({ count, name }: ReachedLimit): string {
  const times = he.limits.weekMaxReached(count)
  return name ? he.limits.shared(name, times) : times
}

/** המגבלות של המאכל, שלו והמשותפות: "עד 3 פעמים בשבוע", "ביצה: עד 3 פעמים בשבוע" */
export function weekLimitLabels(
  food: Pick<Food, 'maxPerWeek'> & { id: string },
  limits: readonly WeekLimit[],
): string[] {
  return [
    ...(food.maxPerWeek ? [he.limits.weekMax(food.maxPerWeek)] : []),
    ...limits
      .filter((l) => l.foods.includes(food.id))
      .map((l) => he.limits.shared(l.name, he.limits.weekMax(l.max))),
  ]
}

/** שם של מגבלה משותפת: לא ריק, לא ארוך מדי ולא קיים */
export function weekLimitNameProblem(
  name: string,
  others: readonly WeekLimit[],
): string | undefined {
  const trimmed = name.trim()
  if (!trimmed || trimmed.length > LIMITS.weekLimitNameMax) return he.weekLimits.invalidName
  return others.some((l) => l.name === trimmed) ? he.weekLimits.duplicate : undefined
}
