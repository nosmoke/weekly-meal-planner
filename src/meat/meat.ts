/**
 * בשר זמין לשבוע (DESIGN §5.15, v2.21.0): בשר לא קונים מהיום למחר, ולכן בוחרים לכל שבוע
 * אילו מנות בשר יש. הבחירה היא רשימת מזהי מאכלים. בלי בחירה (null) כל הבשר זמין, ורשימה
 * ריקה אומרת שבוע בלי בשר. פונקציות טהורות.
 */
import type { FoodWithId } from '../data/foods'
import type { Day, MealItem } from '../data/types'
import type { ISODate } from '../week/dates'

/** המאכלים שזמינים לשבוע, או null כשלא בחרו וכל הבשר זמין */
export type AvailableMeat = ReadonlySet<string> | null

export const MEAT_IDS_MAX = 200

export function isMeat(food: Pick<FoodWithId, 'meat' | 'categories'>): boolean {
  return food.meat === true && food.categories.includes('protein')
}

/** מנות הבשר שאפשר לבחור מהן: כל הבשר הפעיל במאגר */
export function meatFoods(foods: FoodWithId[]): FoodWithId[] {
  return foods.filter((f) => !f.archived && isMeat(f))
}

/** האם אפשר להכין את המאכל בשבוע הזה. מאכל שאינו בשר תמיד זמין */
export function isAvailable(
  food: Pick<FoodWithId, 'id' | 'meat' | 'categories'>,
  available: AvailableMeat | undefined,
): boolean {
  return !available || !isMeat(food) || available.has(food.id)
}

/** פריט בארוחה שמכינים ממנו בשר שלא זמין. שאריות כבר מוכנות, ולכן לא נבדקות */
export function isUnavailableItem(
  item: MealItem,
  byId: ReadonlyMap<string, FoodWithId>,
  available: AvailableMeat | undefined,
): boolean {
  const food = item.foodId && !item.leftoverFrom ? byId.get(item.foodId) : undefined
  return food !== undefined && !isAvailable(food, available)
}

/** בשר שכבר בתפריט של השבוע אבל לא זמין, בלי כפילויות, לפי הסדר בתפריט */
export function unavailableInMenu(
  days: Record<ISODate, Day | undefined>,
  dates: ISODate[],
  foods: FoodWithId[],
  available: AvailableMeat | undefined,
): FoodWithId[] {
  const byId = new Map(foods.map((f) => [f.id, f]))
  const ids = new Set(
    dates.flatMap((date) =>
      Object.values(days[date]?.meals ?? {}).flatMap((entry) =>
        entry.items.flatMap((i) => (isUnavailableItem(i, byId, available) ? [i.foodId!] : [])),
      ),
    ),
  )
  return [...ids].map((id) => byId.get(id)!)
}
