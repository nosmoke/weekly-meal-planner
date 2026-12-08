import type { FoodWithId } from '../data/foods'
import {
  MEAL_TYPES,
  SNACK_MEAL_TYPES,
  type Day,
  type MealType,
  type PlannerSettings,
} from '../data/types'
import { normalizeName } from '../foods/exchange'
import { addDays, daysBetween, type ISODate } from './dates'

export function visibleMealTypes(settings: Pick<PlannerSettings, 'snacksEnabled'>): MealType[] {
  return MEAL_TYPES.filter((m) => settings.snacksEnabled || !SNACK_MEAL_TYPES.includes(m))
}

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
