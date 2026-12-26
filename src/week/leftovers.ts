/**
 * שאריות (DESIGN §5.4): מאכל שהכנה אחת שלו מספיקה ליותר ממה שאכלו בארוחה. המנות
 * שנשארות מוצעות בארוחות של אותו יום ושל היומיים הבאים (או כמה שכתוב ב-keepsDays,
 * למשל ברוטב). פונקציות טהורות.
 */
import type { FoodWithId } from '../data/foods'
import { MEAL_TYPES, type Category, type Day, type MealItem, type MealType } from '../data/types'
import { groupSize } from '../diners/diners'
import { addDays, type ISODate } from './dates'

/** כמה ימים אחרי ההכנה עוד מציעים את השאריות, כשבמאכל לא כתוב אחרת */
export const LEFTOVER_DAYS = 2
/** v2.8.0: הכי הרבה ימים שמאכל יכול להישמר (keepsDays), למשל רוטב (DESIGN §5.11) */
export const MAX_KEEP_DAYS = 7

/** כמה ימים אחרי ההכנה השאריות של המאכל עוד טובות */
export function keepDays(food: Pick<FoodWithId, 'keepsDays'> | undefined): number {
  const n = food?.keepsDays
  // 0: אי אפשר לשמור. מה שנשאר מוצע רק בארוחות מאוחרות יותר באותו יום
  return n !== undefined && Number.isInteger(n) && n >= 0 && n <= MAX_KEEP_DAYS ? n : LEFTOVER_DAYS
}

/** הכי הרבה ימים שמאכל במאגר נשמר, כדי לדעת כמה ימים אחורה לטעון */
export function maxKeepDays(foods: Pick<FoodWithId, 'keepsDays'>[]): number {
  return foods.reduce((max, f) => Math.max(max, keepDays(f)), LEFTOVER_DAYS)
}

export type Leftover = {
  foodId: string
  name: string
  categories: Category[]
  /** תאריך ההכנה */
  from: ISODate
  /** כמה מנות נשארו */
  servings: number
}

export type MealTarget = { date: ISODate; mealType: MealType }

/** הימים שצריך לטעון כדי לחשב שאריות לתאריכים האלה. keep: כמה ימים אחורה (maxKeepDays) */
export function leftoverRange(
  from: ISODate,
  to: ISODate,
  keep = LEFTOVER_DAYS,
): { from: ISODate; to: ISODate } {
  return { from: addDays(from, -Math.max(keep, LEFTOVER_DAYS)), to: addDays(to, LEFTOVER_DAYS) }
}

function before(a: MealTarget, b: MealTarget): boolean {
  return (
    a.date < b.date ||
    (a.date === b.date && MEAL_TYPES.indexOf(a.mealType) < MEAL_TYPES.indexOf(b.mealType))
  )
}

/**
 * השאריות שזמינות לארוחה. currentItems הם הפריטים שבעורך כרגע, במקום מה ששמור
 * בארוחה עצמה.
 */
export function leftoversFor(
  target: MealTarget,
  days: Iterable<Day>,
  foods: FoodWithId[],
  currentItems?: MealItem[],
): Leftover[] {
  const byId = new Map(foods.map((f) => [f.id, f]))
  const extra = new Map<string, Leftover>()
  const consumed = new Map<string, number>()
  const key = (foodId: string, from: ISODate) => `${foodId}@${from}`

  for (const day of days) {
    for (const mealType of MEAL_TYPES) {
      const meal = day.meals[mealType]
      if (!meal) continue
      const isTarget = day.date === target.date && mealType === target.mealType
      const items = isTarget ? (currentItems ?? meal.items) : meal.items
      for (const item of items) {
        if (!item.foodId) continue
        if (item.leftoverFrom) {
          const k = key(item.foodId, item.leftoverFrom)
          consumed.set(k, (consumed.get(k) ?? 0) + (item.servings ?? meal.diners))
          continue
        }
        const food = byId.get(item.foodId)
        if (!food) continue
        // v1.2.0: מנות = כמה מכינים. מה שמעבר לסועדים נשאר
        // v2.24.0: במנה שפוצלה, רק הסועדים שהמאכל בשבילם (DESIGN §5.18)
        const eating = groupSize(item, meal.diners)
        const prepared = plannedServings(item, food, eating)
        if (prepared <= eating) continue
        // שאריות מוצעות רק לארוחות שהמאכל מתאים להן
        if (!food.mealTypes.includes(target.mealType)) continue
        // v2.8.0: כל מאכל נשמר כמה ימים שכתוב בו (keepsDays), ברירת מחדל יומיים
        if (
          day.date < addDays(target.date, -keepDays(food)) ||
          !before({ date: day.date, mealType }, target)
        )
          continue
        const k = key(item.foodId, day.date)
        const prev = extra.get(k)
        extra.set(k, {
          foodId: food.id,
          name: food.name,
          categories: food.categories,
          from: day.date,
          servings: (prev?.servings ?? 0) + prepared - eating,
        })
      }
    }
  }

  // פריטים שנוספו בעורך לארוחה שעוד לא נשמרה
  const targetSaved = [...days].some((d) => d.date === target.date && d.meals[target.mealType])
  if (currentItems && !targetSaved) {
    for (const item of currentItems) {
      if (!item.foodId || !item.leftoverFrom) continue
      const k = key(item.foodId, item.leftoverFrom)
      consumed.set(k, (consumed.get(k) ?? 0) + (item.servings ?? 1))
    }
  }

  return [...extra.entries()]
    .map(([k, l]) => ({ ...l, servings: l.servings - (consumed.get(k) ?? 0) }))
    .filter((l) => l.servings > 0)
    .sort((a, b) => b.from.localeCompare(a.from) || a.name.localeCompare(b.name, 'he'))
}

/**
 * כמה מנות מכינים מפריט (v1.2.0): מה שרשום בו, ואם לא רשום (ארוחות ישנות)
 * כמה שיוצא מהמאכל, ואם גם זה לא ידוע, כמספר הסועדים.
 */
export function plannedServings(
  item: Pick<MealItem, 'servings'>,
  food: Pick<FoodWithId, 'yieldServings'> | undefined,
  diners: number,
): number {
  return item.servings ?? food?.yieldServings ?? diners
}

/**
 * מנות ברירת מחדל למאכל שמוסיפים לארוחה: כמה שיוצא מהמאכל, אחרת כמה שחסר מהסוג
 * שלו בארוחה (v2.17.0, `missingServings`), אחרת כמספר הסועדים.
 */
export function defaultServings(
  food: Pick<FoodWithId, 'yieldServings'> | undefined,
  diners: number,
  missing?: number,
): number {
  return food?.yieldServings ?? missing ?? diners
}

/**
 * v2.17.0: כמה מנות חסרות מהסוג של מאכל שמוסיפים, כשמאכלים מאותו סוג כבר מכסים חלק
 * מהסועדים. נספר כמו המחסור בעורך הארוחה (DESIGN §5.4): לכל סוג של המאכל, סכום המנות
 * של הפריטים שחולקים אותו, והסוג המכוסה ביותר קובע. בלי מחסור חלקי (אין מהסוג, או
 * שכבר יש מספיק): undefined.
 */
export function missingServings(
  categories: readonly string[],
  items: readonly { categories: readonly string[]; servings: number }[],
  diners: number,
): number | undefined {
  const covered = Math.max(
    0,
    ...categories.map((category) =>
      items.reduce(
        (sum, item) => sum + (item.categories.includes(category) ? item.servings : 0),
        0,
      ),
    ),
  )
  return covered > 0 && covered < diners ? diners - covered : undefined
}

/** פריט לארוחה מתוך שאריות: עד כמה שנשאר, ולא יותר ממספר הסועדים. */
export function leftoverItem(leftover: Leftover, diners: number): MealItem {
  return {
    foodId: leftover.foodId,
    name: leftover.name,
    categories: leftover.categories,
    servings: Math.min(leftover.servings, diners),
    leftoverFrom: leftover.from,
  }
}
