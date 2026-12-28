import { MEAL_TYPES, type Day, type MealType } from '../data/types'
import type { ISODate } from '../week/dates'

/**
 * v2.26.0: אותה מנה לא חוזרת בשתי ארוחות באותו יום (DESIGN §5.19). בשונה מהמגבלה לשבוע,
 * גם שאריות נספרות: זו מגבלה על מה שאוכלים. הכול כאן טהור.
 */

type MealRef = { date: ISODate; mealType: MealType }

/** מה אוכלים בכל ארוחה, כולל שאריות: תאריך -> ארוחה -> מזהי המאכלים */
export type Eaten = Map<ISODate, Map<MealType, Set<string>>>

export function addEaten(eaten: Eaten, foodId: string, { date, mealType }: MealRef): void {
  const day = eaten.get(date) ?? new Map<MealType, Set<string>>()
  eaten.set(date, day.set(mealType, new Set(day.get(mealType)).add(foodId)))
}

/** `mealTypes`: הארוחות שמוצגות בלוח. מה שנשמר בארוחה שהוסרה ממנו לא נספר */
export function eatenIn(days: Iterable<Day>, mealTypes: readonly MealType[] = MEAL_TYPES): Eaten {
  const eaten: Eaten = new Map()
  for (const day of days) {
    for (const mealType of mealTypes) {
      for (const { foodId } of day.meals[mealType]?.items ?? []) {
        if (foodId) addEaten(eaten, foodId, { date: day.date, mealType })
      }
    }
  }
  return eaten
}

/** עותק שאפשר להוסיף לו בלי לשנות את המקור */
export function copyEaten(eaten: Eaten | undefined): Eaten {
  return new Map([...(eaten ?? [])].map(([date, meals]) => [date, new Map(meals)]))
}

/** המאכל כבר בארוחה אחרת באותו יום */
export function eatenSameDay(eaten: Eaten, foodId: string, { date, mealType }: MealRef): boolean {
  return [...(eaten.get(date) ?? [])].some(([m, ids]) => m !== mealType && ids.has(foodId))
}
