import type { Food, MealEntry, MealType, Planner, PlannerSettings, WeekDay } from '../data/types'
import { dayOfWeek, type ISODate } from '../week/dates'

/**
 * מי מבשל (DESIGN §5.8). לכל מאכל אפשר לסמן מי מחברי הלוח יודע להכין אותו, ולכל
 * ארוחה מי מבשל: ידנית, או לפי ברירת המחדל של היום והארוחה (v1.10.1).
 */

/** בארוחה: "לא משנה", גם כשיש ברירת מחדל ליום ולארוחה */
export const ANY_COOK = 'any'

/** המבשל הקבוע בארוחה הזו ביום הזה בשבוע, אם הוגדר */
export function defaultCook(
  settings: Pick<PlannerSettings, 'mealCooks'>,
  weekday: WeekDay,
  mealType: MealType,
): string | undefined {
  return settings.mealCooks?.[`${weekday}`]?.[mealType] || undefined
}

/** מי מבשל בארוחה: מה שנבחר בה ("לא משנה" = אף אחד), ואם לא, ברירת המחדל */
export function cookFor(
  date: ISODate,
  mealType: MealType,
  entry: Pick<MealEntry, 'cook'> | undefined,
  settings: Pick<PlannerSettings, 'mealCooks'>,
): string | undefined {
  if (entry?.cook === ANY_COOK) return undefined
  return entry?.cook || defaultCook(settings, dayOfWeek(date), mealType)
}

/** האם המבשל יודע להכין את המאכל. מאכל בלי רשימה: כל אחד. בלי מבשל: הכול מתאים */
export function canCook(food: Pick<Food, 'cooks'>, cook: string | undefined): boolean {
  if (!cook || !food.cooks?.length) return true
  return food.cooks.includes(cook)
}

/** השם של חבר בלוח, לתצוגה */
export function cookName(planner: Pick<Planner, 'memberInfo'>, uid: string): string {
  const info = planner.memberInfo[uid]
  return info?.displayName || info?.email || '?'
}

/** כל חברי הלוח, גם צופים (מי שמבשל לא חייב לערוך את התפריט), לפי השם */
export function cookOptions(
  planner: Pick<Planner, 'memberIds' | 'memberInfo'>,
): { uid: string; name: string }[] {
  return planner.memberIds
    .map((uid) => ({ uid, name: cookName(planner, uid) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'he'))
}
