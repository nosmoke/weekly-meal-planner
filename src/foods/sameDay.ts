import { MEAL_TYPES, type Day, type MealType } from '../data/types'
import { addDays, type ISODate } from '../week/dates'

/**
 * v2.26.0: אותה מנה לא חוזרת בשתי ארוחות באותו יום (DESIGN §5.19). בשונה מהמגבלה לשבוע,
 * גם שאריות נספרות: זו מגבלה על מה שאוכלים. v2.27.0: ומה שמכינים עדיף שלא יהיה מנה
 * שאוכלים ביום שלפני או ביום שאחרי. הכול כאן טהור.
 */

type MealRef = { date: ISODate; mealType: MealType }

/**
 * מה אוכלים בכל ארוחה: תאריך -> ארוחה -> מזהה המאכל -> מאיזה יום הוא שאריות, או undefined
 * כשמכינים אותו
 */
export type Eaten = Map<ISODate, Map<MealType, Map<string, ISODate | undefined>>>

export function addEaten(
  eaten: Eaten,
  foodId: string,
  { date, mealType }: MealRef,
  leftoverFrom?: ISODate,
): void {
  const day: NonNullable<ReturnType<Eaten['get']>> = eaten.get(date) ?? new Map()
  eaten.set(date, day.set(mealType, new Map(day.get(mealType)).set(foodId, leftoverFrom)))
}

/** `mealTypes`: הארוחות שמוצגות בלוח. מה שנשמר בארוחה שהוסרה ממנו לא נספר */
export function eatenIn(days: Iterable<Day>, mealTypes: readonly MealType[] = MEAL_TYPES): Eaten {
  const eaten: Eaten = new Map()
  for (const day of days) {
    for (const mealType of mealTypes) {
      for (const { foodId, leftoverFrom } of day.meals[mealType]?.items ?? []) {
        if (foodId) addEaten(eaten, foodId, { date: day.date, mealType }, leftoverFrom)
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

/**
 * v2.27.0: אוכלים את המאכל ביום שלפני או ביום שאחרי, ולכן עדיף לא להכין אותו ביום הזה.
 * שאריות מחר של מה שמכינים היום לא נספרות: זו אותה הכנה.
 */
export function eatenNextTo(eaten: Eaten, foodId: string, date: ISODate): boolean {
  return [-1, 1].some((step) =>
    [...(eaten.get(addDays(date, step))?.values() ?? [])].some(
      (foods) => foods.has(foodId) && foods.get(foodId) !== date,
    ),
  )
}
