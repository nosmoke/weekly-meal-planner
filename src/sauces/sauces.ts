/**
 * רטבים (DESIGN §5.11, v2.8.0): רוטב הוא מאכל מסוג 'sauce' שמכינים ממנו כמה מנות, ומגישים
 * אותו עם מאכלים שונים לאורך כמה ימים. ברוטב שומרים עם מה הוא הולך (`pairsWith`). הקשר
 * הולך לשני הכיוונים: פסטו הולך עם פסטה, ולכן גם פסטה הולכת עם פסטו. פונקציות טהורות.
 */
import type { FoodWithId } from '../data/foods'
import type { Category, MealItem, MealType } from '../data/types'

export const PAIRS_MAX = 30

export function isSauce(food: { categories: readonly Category[] } | undefined): boolean {
  return Boolean(food?.categories.includes('sauce'))
}

/** האם שני המאכלים הולכים יחד, לפי מה שנשמר באחד מהם */
export function goesWith(
  a: Pick<FoodWithId, 'id' | 'pairsWith'>,
  b: Pick<FoodWithId, 'id' | 'pairsWith'>,
): boolean {
  return a.id !== b.id && Boolean(a.pairsWith?.includes(b.id) || b.pairsWith?.includes(a.id))
}

/**
 * מאכלים שהולכים עם מה שכבר בארוחה: רטבים למאכלים שבה, ומאכלים לרוטב שבה. רק פעילים,
 * שמתאימים לארוחה ושעוד לא בה. לפי שם.
 */
export function pairingSuggestions(
  items: MealItem[],
  foods: FoodWithId[],
  mealType: MealType,
): FoodWithId[] {
  const byId = new Map(foods.map((f) => [f.id, f]))
  const inMeal = items.flatMap((i) => {
    const food = i.foodId ? byId.get(i.foodId) : undefined
    return food ? [food] : []
  })
  if (inMeal.length === 0) return []
  const ids = new Set(inMeal.map((f) => f.id))
  return foods
    .filter(
      (f) =>
        !f.archived &&
        !ids.has(f.id) &&
        f.mealTypes.includes(mealType) &&
        inMeal.some((m) => goesWith(f, m)),
    )
    .sort((a, b) => Number(isSauce(b)) - Number(isSauce(a)) || a.name.localeCompare(b.name, 'he'))
}

/**
 * סדר התצוגה של פריטי ארוחה: כל רוטב מיד אחרי המאכל הראשון שהוא הולך איתו, ומסומן
 * `joined`, כדי להציג "פסטה + פסטו". רוטב בלי מאכל מתאים נשאר במקומו.
 */
export function arrangeWithSauces<T extends MealItem>(
  items: T[],
  foods: FoodWithId[],
): { item: T; joined: boolean }[] {
  const byId = new Map(foods.map((f) => [f.id, f]))
  const foodOf = (item: MealItem) => (item.foodId ? byId.get(item.foodId) : undefined)
  const partnerOf = new Map<number, number>()
  items.forEach((item, index) => {
    const food = foodOf(item)
    if (!food || !isSauce(food)) return
    const partner = items.findIndex((other, i) => {
      const otherFood = foodOf(other)
      return i !== index && otherFood && !isSauce(otherFood) && goesWith(food, otherFood)
    })
    if (partner >= 0) partnerOf.set(index, partner)
  })
  const result: { item: T; joined: boolean }[] = []
  items.forEach((item, index) => {
    if (partnerOf.has(index)) return
    result.push({ item, joined: false })
    partnerOf.forEach((partner, sauce) => {
      if (partner === index) result.push({ item: items[sauce], joined: true })
    })
  })
  return result
}
