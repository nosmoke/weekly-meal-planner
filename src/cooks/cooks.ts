import { LIMITS } from '../data/types'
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

/**
 * v2.5.0: מבשל בלי חשבון (DESIGN §5.8). המזהה שלו קבוע: מזהה חדש (`g_...`), או ה-uid של
 * חבר שעזב. כשמחברים אותו לחשבון נשמר ב-`uid`, והמזהה לא משתנה.
 */
export type CookSettings = Pick<PlannerSettings, 'mealCooks' | 'guestCooks'>

export type CookOption = {
  id: string
  name: string
  /** יש לו חשבון בלוח, ולכן הוא מקבל התראות */
  hasAccount: boolean
}

/** החשבון שמאחורי מבשל: ה-uid שאליו שולחים התראות. מבשל בלי חשבון: מזהה שאף משתמש לא מחזיק */
export function cookAccount(settings: Pick<PlannerSettings, 'guestCooks'>, id: string): string {
  return settings.guestCooks?.[id]?.uid ?? id
}

/** המזהה הקבוע של מבשל: חבר שחובר למבשל בלי חשבון מיוצג על ידי המבשל הזה */
export function canonicalCook(settings: Pick<PlannerSettings, 'guestCooks'>, id: string): string {
  const guests = settings.guestCooks ?? {}
  if (guests[id]) return id
  return Object.entries(guests).find(([, g]) => g.uid === id)?.[0] ?? id
}

/** מי מבשל בארוחה: מה שנבחר בה ("לא משנה" = אף אחד), ואם לא, ברירת המחדל */
export function cookFor(
  date: ISODate,
  mealType: MealType,
  entry: Pick<MealEntry, 'cook'> | undefined,
  settings: CookSettings,
): string | undefined {
  if (entry?.cook === ANY_COOK) return undefined
  const cook = entry?.cook || defaultCook(settings, dayOfWeek(date), mealType)
  return cook ? canonicalCook(settings, cook) : undefined
}

/** האם המבשל יודע להכין את המאכל. מאכל בלי רשימה: כל אחד. בלי מבשל: הכול מתאים */
export function canCook(food: Pick<Food, 'cooks'>, cook: string | undefined): boolean {
  if (!cook || !food.cooks?.length) return true
  return food.cooks.includes(cook)
}

type CookPlanner = Pick<Planner, 'memberIds' | 'memberInfo'> & {
  settings?: Pick<PlannerSettings, 'guestCooks'>
}

/** השם של מבשל, לתצוגה. מבשל שחובר לחשבון: השם של החשבון, כל עוד הוא בלוח */
export function cookName(planner: CookPlanner, id: string): string {
  const guest = planner.settings?.guestCooks?.[id]
  const info = planner.memberInfo[guest?.uid ?? id]
  return info?.displayName || info?.email || guest?.name || '?'
}

/**
 * כל מי שיכול לבשל, לפי השם: המבשלים בלי חשבון (גם אלה שחוברו לחשבון), וחברי הלוח
 * שלא חוברו לאף אחד מהם. גם צופים, כי מי שמבשל לא חייב לערוך את התפריט.
 */
export function cookOptions(planner: CookPlanner): CookOption[] {
  const guests = Object.entries(planner.settings?.guestCooks ?? {})
  const covered = new Set(guests.flatMap(([id, g]) => [id, ...(g.uid ? [g.uid] : [])]))
  return [
    ...guests.map(([id, g]) => ({
      id,
      name: cookName(planner, id),
      hasAccount: planner.memberIds.includes(g.uid ?? id),
    })),
    ...planner.memberIds
      .filter((uid) => !covered.has(uid))
      .map((uid) => ({ id: uid, name: cookName(planner, uid), hasAccount: true })),
  ].sort((a, b) => a.name.localeCompare(b.name, 'he'))
}

/** מזהה חדש למבשל בלי חשבון */
export function newGuestCookId(random: () => number = Math.random): string {
  return `g_${Math.floor(random() * 36 ** 8)
    .toString(36)
    .padStart(8, '0')}`
}

/** השם שנשאר לחבר שעוזב, כשהוא הופך למבשל בלי חשבון */
export function leftMemberName(info: { displayName: string; email: string } | undefined): string {
  const name = info?.displayName.trim() || info?.email.split('@')[0] || '?'
  return name.slice(0, LIMITS.guestCookNameMax)
}

/**
 * חבר שעוזב או מוסר הופך למבשל בלי חשבון עם אותו השם, ובאותו מזהה, כדי שהסימונים
 * שלו יישארו. מחזיר undefined כשאין צורך (הוא כבר מבשל בלי חשבון שחובר אליו).
 */
export function guestForLeavingMember(
  planner: CookPlanner,
  uid: string,
): { id: string; name: string } | undefined {
  const guests = planner.settings?.guestCooks ?? {}
  if (guests[uid] || Object.values(guests).some((g) => g.uid === uid)) return undefined
  return { id: uid, name: leftMemberName(planner.memberInfo[uid]) }
}
