/**
 * שדרוגים (DESIGN §5.13, v2.15.0): מאכל שאפשר להוסיף למנה רק בחלק מהארוחות שבהן אוכלים
 * אותה. שיפודי פרגית עם טורטיה בערב הראשון, ולמחרת השאריות בלי. במנה שומרים את מזהי
 * השדרוגים שלה (`upgrades`). בארוחה השדרוג הוא פריט רגיל, ולכן הוא ממלא משבצת ונספר
 * בסועדים לפי הסוג שלו (פחמימה, ירק, חלבון). פונקציות טהורות.
 */
import type { FoodWithId } from '../data/foods'
import type { MealItem } from '../data/types'
import { goesWith, isSauce } from '../sauces/sauces'

export const UPGRADES_MAX = 30

/** האם `upgrade` הוא שדרוג של `base` */
export function isUpgradeOf(
  upgrade: Pick<FoodWithId, 'id'>,
  base: Pick<FoodWithId, 'id' | 'upgrades'>,
): boolean {
  return upgrade.id !== base.id && Boolean(base.upgrades?.includes(upgrade.id))
}

/**
 * השדרוגים של המנות שבארוחה, שעוד לא בה. רק פעילים, לפי הסדר שנשמר במנה. גם בלי
 * `mealTypes` של הארוחה: השדרוג נבחר למנה, ולכן הוא מתאים לכל ארוחה שהמנה בה.
 */
export function upgradeSuggestions(items: MealItem[], foods: FoodWithId[]): FoodWithId[] {
  const byId = new Map(foods.map((f) => [f.id, f]))
  const inMeal = new Set(items.flatMap((i) => (i.foodId ? [i.foodId] : [])))
  const result: FoodWithId[] = []
  for (const id of inMeal) {
    for (const upgradeId of byId.get(id)?.upgrades ?? []) {
      const upgrade = byId.get(upgradeId)
      if (upgrade && !upgrade.archived && !inMeal.has(upgrade.id) && !result.includes(upgrade)) {
        result.push(upgrade)
      }
    }
  }
  return result
}

/** מנות חדשות בארוחה (לא שאריות), שיש להן שדרוגים: בשבילן ההמלצה מעדיפה שדרוג */
export function freshUpgradeIds(items: MealItem[], foods: FoodWithId[]): Set<string> {
  const byId = new Map(foods.map((f) => [f.id, f]))
  const ids = new Set<string>()
  for (const item of items) {
    if (item.leftoverFrom || !item.foodId) continue
    for (const id of byId.get(item.foodId)?.upgrades ?? []) ids.add(id)
  }
  return ids
}

/**
 * סדר התצוגה של פריטי ארוחה: כל שדרוג מיד אחרי המנה שלו, ואחריהם כל רוטב מיד אחרי
 * המאכל הראשון שהוא הולך איתו (v2.8.0). מה שמצטרף מסומן `joined`, כדי להציג
 * "שיפודי פרגית + טורטיה" ו"פסטה + פסטו". פריט בלי שותף נשאר במקומו.
 */
export function arrangeMeal<T extends MealItem>(
  items: T[],
  foods: FoodWithId[],
): { item: T; joined: boolean }[] {
  const byId = new Map(foods.map((f) => [f.id, f]))
  const foodOf = (item: MealItem) => (item.foodId ? byId.get(item.foodId) : undefined)
  const partnerOf = new Map<number, number>()
  // בלי מעגל: שדרוג לא מצטרף למנה שמצטרפת אליו
  const reaches = (from: number, target: number) => {
    for (let at: number | undefined = from; at !== undefined; at = partnerOf.get(at)) {
      if (at === target) return true
    }
    return false
  }
  items.forEach((item, index) => {
    const food = foodOf(item)
    if (!food) return
    const partner = items.findIndex((other, i) => {
      const otherFood = foodOf(other)
      if (i === index || !otherFood || reaches(i, index)) return false
      return isSauce(food)
        ? !isSauce(otherFood) && goesWith(food, otherFood)
        : isUpgradeOf(food, otherFood)
    })
    if (partner >= 0) partnerOf.set(index, partner)
  })
  const result: { item: T; joined: boolean }[] = []
  const emit = (index: number, joined: boolean) => {
    result.push({ item: items[index], joined })
    const attached = [...partnerOf].filter(([, p]) => p === index).map(([i]) => i)
    // שדרוגים קודם, ורטבים בסוף
    const sauceLast = (i: number) => Number(isSauce(foodOf(items[i])))
    attached.sort((a, b) => sauceLast(a) - sauceLast(b) || a - b)
    for (const i of attached) emit(i, true)
  }
  items.forEach((_, index) => {
    if (!partnerOf.has(index)) emit(index, false)
  })
  return result
}
