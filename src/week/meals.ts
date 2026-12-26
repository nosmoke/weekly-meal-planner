import type { FoodWithId } from '../data/foods'
import { MEAL_TYPES, type Day, type MealItem, type MealType } from '../data/types'
import { normalizeName } from '../foods/exchange'
import { addDays, daysBetween, type ISODate } from './dates'

export { visibleMealTypes } from '../data/types'

/**
 * הצעות מהמאגר לארוחה: רק מאכלים פעילים שתואמים לחיפוש. קודם מתאימים לארוחה,
 * בתוכם קודם מועדפים, ואז לפי שם.
 */
export function suggestFoods(
  foods: FoodWithId[],
  mealType: MealType,
  search: string,
  excludeIds: string[] = [],
  limit = 8,
): FoodWithId[] {
  const term = normalizeName(search)
  const rank = (f: FoodWithId) => (f.mealTypes.includes(mealType) ? 0 : 2) + (f.favorite ? 0 : 1)
  return foods
    .filter(
      (f) =>
        !f.archived &&
        !excludeIds.includes(f.id) &&
        (!term || normalizeName(f.name).includes(term)),
    )
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'he'))
    .slice(0, limit)
}

/**
 * v2.22.0: הארוחות שמעתיקים, בלי הזמן שנקבע להן במקור ועם מה שנקבע ביעד: כמה זמן יש
 * שייך ליום ולא לתפריט (DESIGN §5.5).
 */
export function keepTimes(source: Day['meals'], target: Day['meals'] = {}): Day['meals'] {
  const out: Day['meals'] = {}
  for (const mealType of MEAL_TYPES) {
    const from = source[mealType]
    const at = target[mealType]
    const time = at?.time ? { time: at.time } : {}
    if (from) {
      const { time: _old, ...entry } = from
      out[mealType] = { ...entry, ...time }
    } else if (at?.time) {
      const who = at.dinerIds ? { dinerIds: at.dinerIds } : {}
      out[mealType] = { items: [], diners: at.diners, ...who, source: 'manual', ...time }
    }
  }
  return out
}

/** העתקת שבוע: כל אחד משבעת ימי היעד מקבל את הארוחות של היום המקביל במקור (או ריק). */
export function planWeekCopy(
  sourceStart: ISODate,
  targetStart: ISODate,
  days: Record<ISODate, Day>,
): { meals: Day['meals']; to: ISODate }[] {
  return Array.from({ length: 7 }, (_, i) => ({
    meals: days[addDays(sourceStart, i)]?.meals ?? {},
    to: addDays(targetStart, i),
  }))
}

export function weeksBetween(a: ISODate, b: ISODate): number {
  return Math.round(daysBetween(a, b) / 7)
}

/**
 * פריט שמקושר למאגר מקבל את השם והקטגוריות העדכניים של המאכל, כך ששינוי במאגר
 * מופיע בכל הארוחות. אם המאכל נמחק מהמאגר, נשאר העותק ששמור בארוחה.
 */
export function withCurrentFood(items: MealItem[], foods: FoodWithId[]): MealItem[] {
  if (items.every((i) => !i.foodId)) return items
  const byId = new Map(foods.map((f) => [f.id, f]))
  return items.map((item) => {
    const food = item.foodId ? byId.get(item.foodId) : undefined
    return food ? { ...item, name: food.name, categories: food.categories } : item
  })
}

/** ימים שנמחקו בניקוי, עם הארוחות שלהם, בצורה ש-copyDays מקבל לשחזור. */
export type ClearedDays = { meals: Day['meals']; to: ISODate }[]

/** מספר הארוחות המתוכננות בימים. */
export function mealCount(days: ClearedDays): number {
  return days.reduce((sum, d) => sum + Object.keys(d.meals).length, 0)
}

/**
 * כמה ארוחות בשבוע כבר מתוכננות (DESIGN §7.3, v1.5.0). ארוחה שסומנה כלא רלוונטית
 * לא נספרת בכלל, וארוחה עם מאכלים או הערה נחשבת מתוכננת.
 */
export function weekProgress(
  days: Record<ISODate, Day>,
  dates: ISODate[],
  mealTypes: MealType[],
): { planned: number; total: number } {
  let planned = 0
  let total = 0
  for (const date of dates) {
    for (const mealType of mealTypes) {
      const entry = days[date]?.meals[mealType]
      if (entry?.skipped) continue
      total++
      if (entry && (entry.items.length > 0 || entry.note)) planned++
    }
  }
  return { planned, total }
}

/** היום שנבחר כברירת מחדל בפריסה של יום אחד: היום, אם הוא בשבוע, אחרת היום הראשון */
export function defaultFocusDate(dates: ISODate[], todayDate: ISODate): ISODate {
  return dates.includes(todayDate) ? todayDate : dates[0]
}
