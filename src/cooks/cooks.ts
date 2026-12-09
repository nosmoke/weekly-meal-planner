import type { Food, MealEntry, Planner, PlannerSettings, WeekDay } from '../data/types'
import { dayOfWeek, type ISODate } from '../week/dates'

/**
 * מי מבשל (DESIGN §5.8, v1.10.0). לכל מאכל אפשר לסמן מי מחברי הלוח יודע להכין
 * אותו, ולכל ארוחה מי מבשל: ידנית, או לפי היום בשבוע.
 */

/** המבשל הקבוע ביום הזה בשבוע, אם הוגדר */
export function dayCook(
  settings: Pick<PlannerSettings, 'dayCooks'>,
  weekday: WeekDay,
): string | undefined {
  return settings.dayCooks?.[`${weekday}`] || undefined
}

/** מי מבשל בארוחה: מה שנבחר בה, ואם לא, לפי היום בשבוע */
export function cookFor(
  date: ISODate,
  entry: Pick<MealEntry, 'cook'> | undefined,
  settings: Pick<PlannerSettings, 'dayCooks'>,
): string | undefined {
  return entry?.cook || dayCook(settings, dayOfWeek(date))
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
