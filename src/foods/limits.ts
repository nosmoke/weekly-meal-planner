import {
  MEAL_TYPES,
  type Food,
  type MealEntry,
  type MealType,
  type PlannerSettings,
  type WeekDay,
} from '../data/types'
import { he } from '../i18n/he'
import { dayOfWeek, startOfWeek, type ISODate } from '../week/dates'

/**
 * v2.20.0: מגבלות על מה שמכינים: מאכל שמכינים רק בחלק מהימים או רק לחלק מהארוחות
 * שלו, וארוחה בלי תנור (DESIGN §5.14). שאריות כבר מוכנות, ולכן המגבלות לא חלות עליהן.
 */

/** מותר להכין את המאכל ביום הזה. בלי `allowedDays`: בכל יום */
export function allowedOn(food: Pick<Food, 'allowedDays'>, date: ISODate): boolean {
  return !food.allowedDays?.length || food.allowedDays.includes(dayOfWeek(date))
}

/** מכינים את המאכל לארוחה הזו, ולא רק אוכלים בה את השאריות שלו. בלי `prepMeals`: לכל ארוחה */
export function preparedFor(food: Pick<Food, 'prepMeals'>, mealType: MealType): boolean {
  return !food.prepMeals?.length || food.prepMeals.includes(mealType)
}

export function usesOven(food: Pick<Food, 'prep'>): boolean {
  return food.prep?.oven !== undefined
}

/** הארוחה בלי תנור: מה שנקבע בארוחה עצמה, ואם לא, ברירת המחדל של סוג הארוחה */
export function isNoOven(
  settings: Pick<PlannerSettings, 'noOvenMeals'>,
  mealType: MealType,
  entry?: Pick<MealEntry, 'noOven'>,
): boolean {
  return entry?.noOven ?? settings.noOvenMeals?.includes(mealType) ?? false
}

/** ימים תקינים, בלי כפילויות ולפי הסדר. אף יום או כל הימים: אין מגבלה, ולכן undefined */
export function cleanDays(raw: unknown): WeekDay[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const days = ([0, 1, 2, 3, 4, 5, 6] as const).filter((d) => raw.includes(d))
  return days.length > 0 && days.length < 7 ? days : undefined
}

/** ארוחות תקינות מתוך הארוחות של המאכל. אף אחת או כולן: אין מגבלה, ולכן undefined */
export function cleanPrepMeals(raw: unknown, mealTypes: readonly MealType[]) {
  if (!Array.isArray(raw)) return undefined
  const meals = MEAL_TYPES.filter((m) => mealTypes.includes(m) && raw.includes(m))
  return meals.length > 0 && meals.length < mealTypes.length ? meals : undefined
}

/** "מכינים רק ל: ערב", או undefined כשאין מגבלה */
export function prepMealsLabel(food: Pick<Food, 'prepMeals'>): string | undefined {
  return food.prepMeals?.length
    ? he.limits.onlyMeals(food.prepMeals.map((m) => he.mealTypes[m]).join(', '))
    : undefined
}

/** "רק בימים: שישי, שבת", או undefined כשאין מגבלה */
export function daysLabel(food: Pick<Food, 'allowedDays'>): string | undefined {
  return food.allowedDays?.length
    ? he.limits.onlyDays(food.allowedDays.map((d) => he.weekDays[d]).join(', '))
    : undefined
}

/** v2.23.0: הגבול העליון לשדה "עד כמה פעמים בשבוע" */
export const MAX_PER_WEEK = 20

export function cleanMaxPerWeek(raw: unknown): number | undefined {
  return typeof raw === 'number' && Number.isInteger(raw) && raw >= 1 && raw <= MAX_PER_WEEK
    ? raw
    : undefined
}

/** כמה מהתאריכים (תאריך לכל ארוחה) נמצאים בשבוע של היום הזה, לפי יום תחילת השבוע בלוח */
export function timesInWeek(
  dates: readonly ISODate[] | undefined,
  date: ISODate,
  weekStartDay: WeekDay,
): number {
  const start = startOfWeek(date, weekStartDay)
  return (dates ?? []).filter((d) => startOfWeek(d, weekStartDay) === start).length
}

/**
 * v2.23.0: המאכל כבר בתפריט כמספר הפעמים שמותר בשבוע (DESIGN §5.16). זו מגבלה על מה
 * שאוכלים ולא על מה שמכינים, ולכן גם שאריות נספרות, וגם הן לא מומלצות מעבר לה.
 */
export function reachedWeekMax(
  food: Pick<Food, 'maxPerWeek'>,
  dates: readonly ISODate[] | undefined,
  date: ISODate,
  weekStartDay: WeekDay,
): boolean {
  return food.maxPerWeek !== undefined && timesInWeek(dates, date, weekStartDay) >= food.maxPerWeek
}

/** "עד 3 פעמים בשבוע", או undefined כשאין מגבלה */
export function weekMaxLabel(food: Pick<Food, 'maxPerWeek'>): string | undefined {
  return food.maxPerWeek ? he.limits.weekMax(food.maxPerWeek) : undefined
}
