import type { FoodWithId } from '../data/foods'
import type { Day, FoodRequestWithId } from '../data/types'
import { MEAL_TYPES } from '../data/types'
import { canCook } from '../cooks/cooks'
import { likedByAll, likes } from '../diners/diners'
import { isAvailable, type AvailableMeat } from '../meat/meat'
import { allowedOn, preparedFor, usesOven } from '../foods/limits'
import { addServed, reachedWeekLimit, type WeekContext } from '../foods/weekLimits'
import { addEaten, copyEaten, eatenNextTo, eatenSameDay, type Eaten } from '../foods/sameDay'
import { targetKey, type PlanTarget, type Rng } from '../recommend/recommend'
import { addDays, type ISODate } from '../week/dates'

/**
 * v2.13.0: בקשות למאכלים לשבוע (DESIGN §5.12). הכול כאן טהור, כמו ההמלצות.
 */

/** טווח השבועות לשאילתה: שבוע לכל כיוון, כי יום תחילת השבוע יכול להשתנות */
export function requestQueryRange(start: ISODate): { from: ISODate; to: ISODate } {
  return { from: addDays(start, -6), to: addDays(start, 6) }
}

/** היום שהבקשה שייכת אליו: היום שביקשו, ואם לא ביקשו, תחילת השבוע שבו נוצרה */
function anchorOf(request: Pick<FoodRequestWithId, 'week' | 'date'>): ISODate {
  return request.date ?? request.week
}

/** הבקשות של השבוע הזה, לפי הסדר: קודם הישנות */
export function requestsOfWeek(
  requests: FoodRequestWithId[],
  dates: ISODate[],
): FoodRequestWithId[] {
  const inWeek = new Set(dates)
  return requests
    .filter((r) => inWeek.has(anchorOf(r)))
    .sort(
      (a, b) =>
        (a.createdAt?.toMillis?.() ?? Infinity) - (b.createdAt?.toMillis?.() ?? Infinity) ||
        a.id.localeCompare(b.id),
    )
}

/**
 * איפה המאכל כבר בתפריט של השבוע (לא כשאריות), או undefined. ביקשו יום או ארוחה:
 * קודם שם, ואם לא, בכל השבוע.
 */
export function fulfilledAt(
  request: Pick<FoodRequestWithId, 'foodId' | 'date' | 'mealType'>,
  days: Record<ISODate, Day | undefined>,
  dates: ISODate[],
): PlanTarget | undefined {
  const all = dates.flatMap((date) =>
    MEAL_TYPES.flatMap((mealType) =>
      (days[date]?.meals[mealType]?.items ?? []).some(
        (i) => i.foodId === request.foodId && !i.leftoverFrom,
      )
        ? [{ date, mealType }]
        : [],
    ),
  )
  const exact = all.find(
    (t) =>
      (!request.date || t.date === request.date) &&
      (!request.mealType || t.mealType === request.mealType),
  )
  return exact ?? all[0]
}

/** למה בקשה לא נכנסה להמלצה */
export type UnplacedReason =
  | 'missing'
  | 'noMeal'
  | 'prepMeal'
  | 'day'
  | 'oven'
  | 'cook'
  | 'meat'
  | 'weekMax'
  | 'sameDay'
  | 'diners'

export type RequestPlacement = {
  /** targetKey -> הבקשות שנכנסו לארוחה הזו */
  placed: Map<string, FoodRequestWithId[]>
  unplaced: { request: FoodRequestWithId; reason: UnplacedReason }[]
}

/** כמה מגבלות יש בבקשה: יום וארוחה קודם, אחר כך אחת מהן, ואחר כך בלי */
function specificity(r: FoodRequestWithId): number {
  return (r.date ? 1 : 0) + (r.mealType ? 1 : 0)
}

/**
 * משבץ את הבקשות בארוחות שממליצים עליהן, לפני ההגרלה הרגילה. כל בקשה נכנסת לארוחה
 * שמתאימה ליום ולארוחה שביקשו (אם ביקשו), שהמאכל מתאים לה (אם לא ביקשו ארוחה),
 * שהוא לא בארוחה אחרת באותו יום (v2.26.0), שמכינים אותו לארוחה הזו ובאותו יום, שלא חסר בה תנור (v2.20.0), ושהמבשל יודע להכין. מבין המתאימות: זו שיש בה הכי מעט בקשות, ואז היום שיש בו
 * הכי מעט, ובהגרלה. שתי בקשות לאותו מאכל נכנסות פעם אחת, אם המקום מתאים לשתיהן.
 */
export function placeRequests(
  targets: PlanTarget[],
  requests: FoodRequestWithId[],
  foods: FoodWithId[],
  options: {
    cookFor?: (target: PlanTarget) => string | undefined
    /** v2.21.0: הבשר שזמין השבוע (DESIGN §5.15) */
    availableMeat?: AvailableMeat
    /** v2.23.0: התפריט והמגבלות, למספר הפעמים בשבוע (DESIGN §5.16) */
    week?: WeekContext
    /** v2.26.0: מה שכבר בתפריט, כדי שמאכל לא יחזור באותו יום (DESIGN §5.19) */
    eaten?: Eaten
    noOvenFor?: (target: PlanTarget) => boolean
    /** v2.24.0: הסועדים בשמות בכל ארוחה (DESIGN §5.17) */
    dinerIdsFor?: (target: PlanTarget) => string[]
    rng: Rng
  },
): RequestPlacement {
  const byId = new Map(foods.map((f) => [f.id, f]))
  const placed = new Map<string, FoodRequestWithId[]>()
  const unplaced: RequestPlacement['unplaced'] = []
  const perDay = new Map<ISODate, number>()
  const where = new Map<string, PlanTarget[]>()

  // מה שכבר בתפריט, ובהמשך גם הבקשות שכבר שובצו
  const week = options.week && { ...options.week, served: new Map(options.week.served) }
  const eaten = copyEaten(options.eaten)

  const ordered = [...requests].sort((a, b) => specificity(b) - specificity(a))
  for (const request of ordered) {
    const food = byId.get(request.foodId)
    if (!food || food.archived) {
      unplaced.push({ request, reason: 'missing' })
      continue
    }
    if (!isAvailable(food, options.availableMeat)) {
      unplaced.push({ request, reason: 'meat' })
      continue
    }
    const fits = targets.filter(
      (t) =>
        (!request.date || t.date === request.date) &&
        (request.mealType ? t.mealType === request.mealType : food.mealTypes.includes(t.mealType)),
    )
    // כבר שובץ מאכל זהה במקום שמתאים גם לבקשה הזו
    const same = (where.get(food.id) ?? []).find((t) =>
      fits.some((f) => targetKey(f) === targetKey(t)),
    )
    if (same) {
      placed.get(targetKey(same))!.push(request)
      continue
    }
    if (fits.length === 0) {
      unplaced.push({ request, reason: 'noMeal' })
      continue
    }
    const inWeek = fits.filter((t) => !week || !reachedWeekLimit(food, t, week))
    if (inWeek.length === 0) {
      unplaced.push({ request, reason: 'weekMax' })
      continue
    }
    const once = inWeek.filter((t) => !eatenSameDay(eaten, food.id, t))
    if (once.length === 0) {
      unplaced.push({ request, reason: 'sameDay' })
      continue
    }
    const prepared = once.filter((t) => preparedFor(food, t.mealType))
    if (prepared.length === 0) {
      unplaced.push({ request, reason: 'prepMeal' })
      continue
    }
    const onDay = prepared.filter((t) => allowedOn(food, t.date))
    if (onDay.length === 0) {
      unplaced.push({ request, reason: 'day' })
      continue
    }
    const withOven = onDay.filter((t) => !(usesOven(food) && options.noOvenFor?.(t)))
    if (withOven.length === 0) {
      unplaced.push({ request, reason: 'oven' })
      continue
    }
    const cookable = withOven.filter(
      (t) =>
        canCook(food, options.cookFor?.(t)) &&
        // מאכל לא חוזר באותה ארוחה
        !(placed.get(targetKey(t)) ?? []).some((r) => r.foodId === food.id),
    )
    if (cookable.length === 0) {
      unplaced.push({ request, reason: 'cook' })
      continue
    }
    // v2.24.0: לפחות אחד מהסועדים אוהב אותו, ועדיף שכולם. אם רק חלק: המנה תפוצל (§5.18)
    const eatable = cookable.filter((t) => {
      const ids = options.dinerIdsFor?.(t) ?? []
      return ids.length === 0 || ids.some((id) => likes(food, id))
    })
    if (eatable.length === 0) {
      unplaced.push({ request, reason: 'diners' })
      continue
    }
    const load = (t: PlanTarget) =>
      (likedByAll(food, options.dinerIdsFor?.(t)) ? 0 : 100_000) +
      // v2.27.0: עדיף לא ביום שלפני או אחרי יום שאוכלים בו את המאכל (DESIGN §5.19)
      (eatenNextTo(eaten, food.id, t.date) ? 10_000 : 0) +
      (placed.get(targetKey(t))?.length ?? 0) * 100 +
      (perDay.get(t.date) ?? 0)
    const least = Math.min(...eatable.map(load))
    const best = eatable.filter((t) => load(t) === least)
    const target = best[Math.min(best.length - 1, Math.floor(options.rng() * best.length))]
    const key = targetKey(target)
    placed.set(key, [...(placed.get(key) ?? []), request])
    if (week) addServed(week.served, food.id, target)
    addEaten(eaten, food.id, target)
    perDay.set(target.date, (perDay.get(target.date) ?? 0) + 1)
    where.set(food.id, [...(where.get(food.id) ?? []), target])
  }
  return { placed, unplaced }
}

/** המאכלים שנכנסו לארוחה בגלל בקשה, בלי כפילויות */
export function requestedFoodIds(placement: RequestPlacement, target: PlanTarget): string[] {
  return [...new Set((placement.placed.get(targetKey(target)) ?? []).map((r) => r.foodId))]
}
