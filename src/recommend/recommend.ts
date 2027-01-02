import type { FoodWithId } from '../data/foods'
import {
  coverItems,
  coverSlots,
  fitsSlot,
  type Category,
  type Day,
  type MealItem,
  type MealSlot,
  type MealTemplates,
  type MealType,
} from '../data/types'
import { addDays, daysBetween, type ISODate } from '../week/dates'
import {
  defaultServings,
  keepDays,
  leftoverItem,
  missingServings,
  type Leftover,
} from '../week/leftovers'
import { goesWith, isSauce } from '../sauces/sauces'
import { allowedOn, preparedFor, usesOven } from '../foods/limits'
import { isQuick, planSchedule } from '../prep/prep'
import { groupSize, likedByAll, likes } from '../diners/diners'
import { assignSplit, chooseSplit, type SplitOption } from '../diners/split'
import { addServed, reachedWeekLimit, type WeekContext } from '../foods/weekLimits'
import { addEaten, copyEaten, eatenNextTo, eatenSameDay, type Eaten } from '../foods/sameDay'
import { freshUpgradeIds } from '../upgrades/upgrades'
import { canCook } from '../cooks/cooks'
import { isAvailable, type AvailableMeat } from '../meat/meat'
import { MEAL_TYPES } from '../data/types'

/**
 * המלצות מבוססות כללים (DESIGN §5). הכול כאן טהור: אותו קלט ואותו מחולל אקראי
 * נותנים תמיד אותה תוצאה, ולכן אפשר לבדוק את זה בבדיקות יחידה.
 */

/** תבניות ברירת מחדל (DESIGN §5.1). */
export const DEFAULT_MEAL_TEMPLATES: Required<MealTemplates> = {
  breakfast: [
    { categories: ['protein', 'dairy'] },
    { categories: ['carb'] },
    { categories: ['vegetable', 'fruit'] },
  ],
  morningSnack: [{ categories: ['fruit', 'dairy'] }],
  lunch: [
    { categories: ['protein'] },
    { categories: ['carb'] },
    { categories: ['vegetable'] },
    { categories: ['vegetable'] },
  ],
  afternoonSnack: [{ categories: ['fruit', 'dairy'] }],
  dinner: [{ categories: ['protein'] }, { categories: ['carb'] }, { categories: ['vegetable'] }],
}

export const MAX_SLOTS = 8

/** התבנית של ארוחה: מה שנשמר בהגדרות הלוח, ואם אין, ברירת המחדל. */
export function templateFor(templates: MealTemplates | undefined, mealType: MealType): MealSlot[] {
  return templates?.[mealType] ?? DEFAULT_MEAL_TEMPLATES[mealType]
}

/** מחולל מספרים אקראיים בין 0 ל-1. בבדיקות מעבירים מחולל קבוע. */
export type Rng = () => number

/** מחולל דטרמיניסטי לפי זרע (mulberry32), לבדיקות. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** כמה ימים אחורה ההיסטוריה משפיעה על ההמלצה. */
export const HISTORY_DAYS = 14

/** מתי כל מאכל הופיע: foodId -> תאריכים. */
export type Usage = Map<string, ISODate[]>

/** exclude: ארוחות שממליצים עליהן עכשיו, כדי שהתוכן הישן שלהן לא ייחשב היסטוריה. */
export function usageFromDays(days: Iterable<Day>, exclude: PlanTarget[] = []): Usage {
  const skip = new Set(exclude.map(targetKey))
  const usage: Usage = new Map()
  for (const day of days) {
    for (const [mealType, entry] of Object.entries(day.meals)) {
      if (skip.has(`${day.date}:${mealType}`)) continue
      for (const item of entry?.items ?? []) {
        if (!item.foodId) continue
        const dates = usage.get(item.foodId) ?? []
        dates.push(day.date)
        usage.set(item.foodId, dates)
      }
    }
  }
  return usage
}

function addUsage(usage: Usage, foodId: string, date: ISODate) {
  usage.set(foodId, [...(usage.get(foodId) ?? []), date])
}

/**
 * ניקוד של מועמד: 1 בסיס. חזרה באותו יום מורידה הרבה, באותו שבוע (עד 3 ימים
 * לכל כיוון) פחות, ושימוש ב-14 הימים האחרונים קצת, לפי כמה זמן עבר. מועדף מקבל בונוס.
 */
export function scoreFood(food: FoodWithId, date: ISODate, usage: Usage): number {
  let score = food.favorite ? 1.5 : 1
  for (const used of usage.get(food.id) ?? []) {
    const distance = Math.abs(daysBetween(used, date))
    if (distance === 0) score *= 0.05
    else if (distance <= 3) score *= 0.3
    else if (distance <= HISTORY_DAYS) score *= 0.5 + (0.5 * distance) / HISTORY_DAYS
  }
  return score
}

function weightedPick<T>(options: { value: T; weight: number }[], rng: Rng): T | undefined {
  const total = options.reduce((sum, o) => sum + o.weight, 0)
  if (total <= 0) return undefined
  let r = rng() * total
  for (const o of options) {
    r -= o.weight
    if (r < 0) return o.value
  }
  return options[options.length - 1]?.value
}

export type RecommendInput = {
  foods: FoodWithId[]
  mealType: MealType
  date: ISODate
  template: MealSlot[]
  usage: Usage
  rng: Rng
  /** פריטים נעולים: נשארים, וממלאים משבצת שהקטגוריה שלהם מתאימה לה. */
  locked?: MealItem[]
  /** שאריות זמינות (DESIGN §5.4): מועדפות על פני הכנה חדשה באותה משבצת. רק מימים קודמים */
  leftovers?: Leftover[]
  /** מספר הסועדים, לכמות השאריות שנלקחת */
  diners?: number
  /**
   * v2.24.0: הסועדים בשמות שאוכלים בארוחה, מתוך `diners`. רק מאכלים שכולם אוהבים, או מנה
   * אחת שמפוצלת ביניהם (DESIGN §5.17, §5.18)
   */
  dinerIds?: string[]
  /** לפי הזמן שיש לארוחה: מעדיפים מאכלים שמוכנים עד כמה דקות. חסר: בלי הגבלה (DESIGN §5.5) */
  maxMinutes?: number
  /** v1.10.0: מי מבשל. רק מאכלים שהוא יודע להכין (DESIGN §5.8) */
  cook?: string
  /** v2.21.0: הבשר שזמין השבוע (DESIGN §5.15). שאריות של בשר אחר עדיין נכנסות */
  availableMeat?: AvailableMeat
  /** v2.23.0: המאכל כבר בתפריט כמספר הפעמים שמותר בשבוע. שאריות שלו כן נכנסות (DESIGN §5.16) */
  weekMaxReached?: (food: FoodWithId) => boolean
  /** v2.26.0: המאכל בארוחה אחרת באותו יום. לא נבחר, גם לא כשאריות (DESIGN §5.19) */
  sameDay?: (foodId: string) => boolean
  /** v2.27.0: אוכלים את המאכל אתמול או מחר. מכינים אותו רק כשאין מאכל אחר (DESIGN §5.19) */
  nextDay?: (foodId: string) => boolean
  /** v2.20.0: ארוחה בלי תנור: לא מאכלים שנכנסים לתנור. שאריות כן (DESIGN §5.14) */
  noOven?: boolean
}

/** מה שקובע אם מאכל מתאים להעדפה של משבצת (fitsSlot) */
type FoodKind = Pick<FoodWithId, 'meat' | 'carbSize'>

/** v2.8.0: כמה פעמים מאכל שהולך עם שאריות של רוטב מועדף על מאכל אחר באותה משבצת */
export const SAUCE_BOOST = 4

/**
 * v2.15.0: כמה פעמים שדרוג של מנה שמכינים בארוחה מועדף על מאכל אחר באותה משבצת
 * (DESIGN §5.13). מנה שבאה משאריות לא מעדיפה את השדרוגים שלה
 */
export const UPGRADE_BOOST = 4

/** v2.24.0: כמה פעמים שאריות מועדפות על הכנה חדשה כשמפצלים מנה (DESIGN §5.18) */
const LEFTOVER_SPLIT_BOOST = 10

/** v2.27.0: משקל של מאכל שאוכלים אתמול או מחר, כשמפצלים מנה: כמעט אף פעם, אם יש אחר */
const NEXT_DAY_SPLIT_WEIGHT = 0.001

/** המלצה לארוחה אחת. מחזירה את הפריטים הנעולים ואחריהם את מה שנבחר. */
export function recommendMeal(input: RecommendInput): MealItem[] {
  const { foods, mealType, date, template, usage, rng } = input
  const locked = input.locked ?? []
  // v2.12.1: שאריות רק מיום קודם, לא מארוחה מוקדמת יותר באותו יום (DESIGN §5.4)
  // v2.26.0: ולא של מאכל שכבר בארוחה אחרת היום (§5.19)
  const leftovers = (input.leftovers ?? []).filter(
    (l) => l.from < date && !input.sameDay?.(l.foodId),
  )
  const chosenIds = new Set(locked.flatMap((i) => (i.foodId ? [i.foodId] : [])))
  // v2.8.0: שאריות של רוטב (DESIGN §5.11): מעדיפים מאכל שהולך איתן, ומצרפים אותן אליו
  const byId = new Map(foods.map((f) => [f.id, f]))
  const sauceLeftovers = leftovers.flatMap((l) => {
    const sauce = byId.get(l.foodId)
    return sauce && isSauce(sauce) ? [{ leftover: l, sauce }] : []
  })
  const goesWithSauce = (food: FoodWithId) => sauceLeftovers.some((s) => goesWith(s.sauce, food))

  // כל פריט נעול מכסה משבצת לכל סוג שלו (v2.17.2)
  const coveredBy = new Set<number>()
  coverItems(template, locked, coveredBy)
  // מה שנבחר למשבצת מכסה אותה, ובסוגים האחרים שלו גם משבצות בהמשך (v2.17.2)
  const cover = (index: number, slot: MealSlot, categories: readonly Category[]) => {
    coveredBy.add(index)
    coverSlots(
      template,
      categories.filter((c) => !slot.categories.includes(c)),
      coveredBy,
    )
  }

  // v2.19.0: מאכל שבוחרים למשבצת לא ממלא בסוגים האחרים שלו משבצת חלבון שלא מתאימה
  // לו, למשל פשטידת בשר במשבצת הפחמימה של ארוחה שהחלבון בה לא בשר (DESIGN §5.2).
  // v2.20.0: וכך גם משבצת פחמימה שרוצה גודל אחר
  const clashes = (
    index: number,
    slot: MealSlot,
    categories: readonly Category[],
    kind: FoodKind | undefined,
  ) => {
    const covered = new Set(coveredBy).add(index)
    for (const category of categories) {
      if (slot.categories.includes(category)) continue
      const other = template.findIndex((s, i) => !covered.has(i) && s.categories.includes(category))
      if (other < 0) continue
      covered.add(other)
      if (!fitsSlot(template[other], [category], kind)) return true
    }
    return false
  }
  const fits = (
    index: number,
    slot: MealSlot,
    categories: readonly Category[],
    kind: FoodKind | undefined,
  ) => fitsSlot(slot, categories, kind) && !clashes(index, slot, categories, kind)

  const eaters = input.dinerIds ?? []
  const chosen: { index: number; item: MealItem }[] = []
  const items = () => [...locked, ...chosen.map((c) => c.item)]
  // שדרוגים של מנות שכבר בארוחה, לפי מה שנבחר עד עכשיו
  const candidatesFor = (index: number, slot: MealSlot, upgradeIds: ReadonlySet<string>) =>
    foods.filter(
      (f) =>
        !f.archived &&
        !chosenIds.has(f.id) &&
        (f.mealTypes.includes(mealType) || upgradeIds.has(f.id)) &&
        canCook(f, input.cook) &&
        isAvailable(f, input.availableMeat) &&
        !input.weekMaxReached?.(f) &&
        !input.sameDay?.(f.id) &&
        allowedOn(f, date) &&
        preparedFor(f, mealType) &&
        !(input.noOven && usesOven(f)) &&
        fits(index, slot, f.categories, f),
    )
  const weightOf = (f: FoodWithId, upgradeIds: ReadonlySet<string>) =>
    scoreFood(f, date, usage) *
    (goesWithSauce(f) ? SAUCE_BOOST : 1) *
    (upgradeIds.has(f.id) ? UPGRADE_BOOST : 1)
  const inTime = (f: FoodWithId) => input.maxMinutes === undefined || isQuick(f, input.maxMinutes)

  /** v2.24.0: כל הארוחה, עם המאכלים האלה, מוכנה בזמן שיש לה (DESIGN §5.18) */
  const mealInTime = (extra: FoodWithId[]) => {
    if (input.maxMinutes === undefined) return true
    const cooked = items().flatMap((i) => {
      const food = i.foodId && !i.leftoverFrom ? byId.get(i.foodId) : undefined
      return food ? [food] : []
    })
    const schedule = planSchedule([...cooked, ...extra], '12:00')
    return !schedule || schedule.totalMinutes <= input.maxMinutes
  }

  /**
   * v2.24.0: ממלא משבצת בכמה מאכלים, שכל אחד מהם לחלק מהסועדים. `counts`: כמה מאכלים
   * אפשר להוסיף. שאריות מוכנות כבר, ולכן הן מועדפות ולא מוסיפות זמן
   */
  const split = (
    index: number,
    slot: MealSlot,
    need: string[],
    guests: number,
    counts: readonly number[],
  ): boolean => {
    type Dish = { food?: FoodWithId; leftover?: Leftover }
    const upgradeIds = freshUpgradeIds(items(), foods)
    const ready = leftovers.filter(
      (l) => !chosenIds.has(l.foodId) && fits(index, slot, l.categories, byId.get(l.foodId)),
    )
    const readyIds = new Set(ready.map((l) => l.foodId))
    const options: SplitOption<Dish>[] = [
      ...ready
        // אותו מאכל פעם אחת, מההכנה החדשה ביותר
        .filter((l, i) => ready.findIndex((o) => o.foodId === l.foodId) === i)
        .map((leftover) => ({
          value: { leftover },
          likedBy: need.filter((id) => likes(byId.get(leftover.foodId), id)),
          weight: LEFTOVER_SPLIT_BOOST,
        })),
      ...candidatesFor(index, slot, upgradeIds)
        .filter((f) => !readyIds.has(f.id) && inTime(f))
        .map((food) => ({
          value: { food },
          likedBy: need.filter((id) => likes(food, id)),
          weight:
            weightOf(food, upgradeIds) * (input.nextDay?.(food.id) ? NEXT_DAY_SPLIT_WEIGHT : 1),
        })),
    ]
    const found = chooseSplit(
      options,
      need,
      counts,
      (dishes) => mealInTime(dishes.flatMap((d) => (d.food ? [d.food] : []))),
      rng,
    )
    if (!found) return false
    const groups = assignSplit(
      found.map((o) => o.likedBy),
      need,
      guests,
    )
    found.forEach(({ value: { food, leftover } }, i) => {
      const { ids, guests: unnamed } = groups[i]
      if (ids.length === 0) return
      const size = ids.length + unnamed
      const base = leftover
        ? leftoverItem(leftover, size)
        : {
            foodId: food!.id,
            name: food!.name,
            categories: food!.categories,
            servings: defaultServings(food, size),
          }
      chosenIds.add(base.foodId!)
      chosen.push({
        index,
        item: { ...base, dinerIds: ids, ...(unnamed > 0 ? { guests: unnamed } : {}) },
      })
    })
    // רק המשבצת הזו: סוג נוסף של מאכל כזה הוא לחלק מהסועדים, ולא ממלא משבצת אחרת
    coveredBy.add(index)
    return true
  }

  /** משבצות שאין להן מאכל שכולם אוהבים ושמוכן בזמן. מנסים לפצל אחרי שהשאר מלאות */
  const pending: number[] = []
  const pick = (index: number, slot: MealSlot, last: boolean) => {
    const upgradeIds = freshUpgradeIds(items(), foods)
    const leftover = leftovers.find(
      (l) =>
        !chosenIds.has(l.foodId) &&
        likedByAll(byId.get(l.foodId), eaters) &&
        fits(index, slot, l.categories, byId.get(l.foodId)),
    )
    if (leftover) {
      chosenIds.add(leftover.foodId)
      cover(index, slot, leftover.categories)
      chosen.push({ index, item: leftoverItem(leftover, input.diners ?? 2) })
      return
    }
    const all = candidatesFor(index, slot, upgradeIds).filter((f) => likedByAll(f, eaters))
    // רק מאכלים שמספיקים להכין בזמן שיש, אלא אם אין כאלה למשבצת
    const quick = all.filter(inTime)
    if (quick.length === 0 && !last && eaters.length > 1) {
      pending.push(index)
      return
    }
    const fitting = quick.length > 0 ? quick : all
    // v2.27.0: לא אותה מנה יום אחרי יום, אלא אם אין אחרת
    const varied = fitting.filter((f) => !input.nextDay?.(f.id))
    const candidates = varied.length > 0 ? varied : fitting
    const food = weightedPick(
      candidates.map((f) => ({
        value: f,
        weight: weightOf(f, upgradeIds),
      })),
      rng,
    )
    if (!food) return
    chosenIds.add(food.id)
    cover(index, slot, food.categories)
    chosen.push({
      index,
      item: {
        foodId: food.id,
        name: food.name,
        categories: food.categories,
        ...(input.diners ? { servings: defaultServings(food, input.diners) } : {}),
      },
    })
  }
  template.forEach((slot, index) => {
    if (!coveredBy.has(index)) pick(index, slot, false)
  })

  // v2.24.0: מפצלים מנה אחת בארוחה (DESIGN §5.18). קודם כזו שכבר מפוצלת ויש סועדים שנשארו
  // בלי מאכל, למשל בגלל בקשה שרק חלק מהם אוהבים
  let splitDone = false
  for (const item of locked) {
    if (!item.dinerIds) continue
    const index = template.findIndex((s) =>
      fitsSlot(s, item.categories, byId.get(item.foodId ?? '')),
    )
    if (index < 0) continue
    splitDone = true
    const same = [...locked, ...chosen.map((c) => c.item)].filter((o) =>
      template[index].categories.some((c) => o.categories.includes(c)),
    )
    if (same.some((o) => !o.dinerIds)) continue
    const rest = eaters.filter((id) => !same.some((o) => o.dinerIds!.includes(id)))
    if (rest.length > 0 && split(index, template[index], rest, 0, [1, 2])) break
  }
  for (const index of pending) {
    if (coveredBy.has(index)) continue
    if (!splitDone) {
      const guests = Math.max(0, (input.diners ?? 0) - eaters.length)
      splitDone = split(index, template[index], eaters, guests, [2, 3])
      if (splitDone) continue
    }
    pick(index, template[index], true)
  }

  /**
   * v2.27.1: שאריות שלא מספיקות למי שאוכל אותן (DESIGN §5.4): משלימים את המנות שחסרות
   * במאכל אחר מאותו סוג, קודם משאריות אחרות ואז בהכנה חדשה של מאכל אחד
   */
  const complete = (index: number, slot: MealSlot, item: MealItem) => {
    const categories = item.categories.filter((c) => c !== 'sauce' && slot.categories.includes(c))
    const group = item.dinerIds ?? eaters
    const size = groupSize(item, input.diners ?? 2)
    // המחסור נספר כמו בעורך הארוחה. במנה שפוצלה: רק מה שאוכלים הסועדים של השאריות
    const missing = () =>
      missingServings(
        categories,
        items()
          .filter(
            (o) => !item.dinerIds || !o.dinerIds || o.dinerIds.some((id) => group.includes(id)),
          )
          .map((o) => ({ categories: o.categories, servings: o.servings ?? groupSize(o, size) })),
        size,
      )
    const sameKind = (other: readonly Category[]) => categories.some((c) => other.includes(c))
    const forGroup = item.dinerIds
      ? { dinerIds: group, ...(item.guests ? { guests: item.guests } : {}) }
      : {}

    for (const l of leftovers) {
      const short = missing()
      if (short === undefined) return
      const food = byId.get(l.foodId)
      if (chosenIds.has(l.foodId) || !sameKind(l.categories) || !likedByAll(food, group)) continue
      if (!fits(index, slot, l.categories, food)) continue
      chosenIds.add(l.foodId)
      chosen.push({ index, item: { ...leftoverItem(l, short), ...forGroup } })
    }

    const short = missing()
    if (short === undefined) return
    const upgradeIds = freshUpgradeIds(items(), foods)
    const all = candidatesFor(index, slot, upgradeIds).filter((f) => sameKind(f.categories))
    // את השאריות כולם אוהבים, ולכן מספיק שהמאכל הנוסף מתאים לכמה סועדים שחסרות להם מנות
    const guests = size - group.length
    const fansOf = (f: FoodWithId) => group.filter((id) => likes(f, id))
    const forAll = all.filter((f) => likedByAll(f, group))
    const forSome = all.filter((f) => {
      const fans = fansOf(f).length
      return fans > 0 && fans < group.length && fans + guests >= short
    })
    const fitting = [forAll.filter(inTime), forSome.filter(inTime), forAll, forSome].find(
      (list) => list.length > 0,
    )
    if (!fitting) return
    const varied = fitting.filter((f) => !input.nextDay?.(f.id))
    const food = weightedPick(
      (varied.length > 0 ? varied : fitting).map((f) => ({
        value: f,
        weight: weightOf(f, upgradeIds),
      })),
      rng,
    )
    if (!food) return
    const fans = fansOf(food).slice(0, short)
    chosenIds.add(food.id)
    chosen.push({
      index,
      item: {
        foodId: food.id,
        name: food.name,
        categories: food.categories,
        servings: Math.max(defaultServings(food, short), short),
        ...(likedByAll(food, group)
          ? forGroup
          : {
              dinerIds: fans,
              ...(fans.length < short ? { guests: short - fans.length } : {}),
            }),
      },
    })
  }
  for (const item of items().filter((i) => i.leftoverFrom)) {
    template.forEach((slot, index) => {
      if (fitsSlot(slot, item.categories, byId.get(item.foodId ?? ''))) complete(index, slot, item)
    })
  }

  // לפי סדר המשבצות, גם מה שנבחר בסוף
  const picked = chosen.sort((a, b) => a.index - b.index).map((c) => c.item)

  // רוטב אחד לארוחה: שאריות של רוטב שהולך עם אחד המאכלים, אם עוד אין בה רוטב
  const meal = [...locked, ...picked]
  const dishes = meal.flatMap((i) => {
    const food = i.foodId ? byId.get(i.foodId) : undefined
    return food && !isSauce(food) ? [food] : []
  })
  const hasSauce = meal.some((i) => i.categories.includes('sauce'))
  const sauce = hasSauce
    ? undefined
    : sauceLeftovers.find(
        (s) =>
          !chosenIds.has(s.sauce.id) &&
          s.sauce.mealTypes.includes(mealType) &&
          likedByAll(s.sauce, eaters) &&
          dishes.some((d) => goesWith(s.sauce, d)),
      )
  if (sauce) picked.push(leftoverItem(sauce.leftover, input.diners ?? 2))
  return [...locked, ...picked]
}

export type PlanTarget = { date: ISODate; mealType: MealType }

/**
 * המלצה לכמה ארוחות (יום או שבוע), לפי הסדר. כל בחירה נכנסת להיסטוריה, כדי
 * שהארוחות הבאות יגוונו ביחס אליה.
 */
export function recommendMany(
  targets: PlanTarget[],
  base: Omit<
    RecommendInput,
    | 'mealType'
    | 'date'
    | 'template'
    | 'locked'
    | 'leftovers'
    | 'dinerIds'
    | 'weekMaxReached'
    | 'sameDay'
    | 'nextDay'
  > & {
    templates: MealTemplates | undefined
    /** השאריות שזמינות לכל ארוחה, לפי מה ששמור */
    leftoversFor?: (target: PlanTarget) => Leftover[]
    /** v1.2.0: מספר הסועדים בכל ארוחה. ברירת מחדל: base.diners */
    dinersFor?: (target: PlanTarget) => number
    /** v2.24.0: הסועדים בשמות בכל ארוחה (DESIGN §5.17) */
    dinerIdsFor?: (target: PlanTarget) => string[]
    /** עד כמה דקות מכינים מאכל בארוחה (v2.22.0: לפי רמת הזמן שלה), או undefined */
    maxMinutesFor?: (target: PlanTarget) => number | undefined
    /** v1.10.0: מי מבשל בכל ארוחה */
    cookFor?: (target: PlanTarget) => string | undefined
    /** v2.20.0: האם הארוחה בלי תנור */
    noOvenFor?: (target: PlanTarget) => boolean
    /** v2.13.0: מאכלים מבוקשים לכל ארוחה (placeRequests). נכנסים כמו פריטים נעולים */
    requestedFor?: (target: PlanTarget) => string[]
    /** v2.23.0: התפריט והמגבלות, לספירת הפעמים בשבוע (DESIGN §5.16) */
    week?: WeekContext
    /** v2.26.0: מה שכבר בתפריט, כדי שמאכל לא יחזור באותו יום (DESIGN §5.19) */
    eaten?: Eaten
  },
): Map<string, MealItem[]> {
  const usage: Usage = new Map([...base.usage].map(([k, v]) => [k, [...v]]))
  const result = new Map<string, MealItem[]>()
  // v2.23.0: כל הבקשות נספרות מראש, כדי שמה שנבחר לפניהן לא יעבור את המותר בשבוע
  const week = base.week && {
    ...base.week,
    served: new Map(base.week.served),
  }
  // v2.26.0: וגם כדי שארוחה מוקדמת לא תיקח מאכל שביקשו לארוחה אחרת באותו יום
  const eaten = copyEaten(base.eaten)
  for (const t of targets) {
    for (const id of base.requestedFor?.(t) ?? []) {
      if (week) addServed(week.served, id, t)
      addEaten(eaten, id, t)
    }
  }
  // שאריות שכבר שובצו בהמלצה הזו לא מוצעות שוב
  const used = new Map<string, number>()
  const usedKey = (foodId: string, from: string) => `${foodId}@${from}`
  // v1.7.0: שאריות של מאכלים שההמלצה עצמה בחרה, לארוחות שאחריהם (DESIGN §5.4)
  const byId = new Map(base.foods.map((f) => [f.id, f]))
  const planned: (Leftover & { mealType: MealType })[] = []
  const chronological = [...targets].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      MEAL_TYPES.indexOf(a.mealType) - MEAL_TYPES.indexOf(b.mealType),
  )
  for (const { date, mealType } of chronological) {
    const fromPlan = planned.filter(
      (l) =>
        byId.get(l.foodId)?.mealTypes.includes(mealType) &&
        // v2.12.1: לא באותו יום שבו מכינים את המאכל, רק בימים שאחריו
        l.from < date &&
        daysBetween(l.from, date) <= keepDays(byId.get(l.foodId)),
    )
    const leftovers = [...(base.leftoversFor?.({ date, mealType }) ?? []), ...fromPlan]
      .map((l) => ({ ...l, servings: l.servings - (used.get(usedKey(l.foodId, l.from)) ?? 0) }))
      .filter((l) => l.servings > 0)
    const diners = base.dinersFor?.({ date, mealType }) ?? base.diners ?? 0
    // v2.13.0: מאכל מבוקש נכנס לפני ההגרלה, ומכסה משבצת שמתאימה לו (DESIGN §5.12)
    const dinerIds = base.dinerIdsFor?.({ date, mealType }) ?? []
    const requested: MealItem[] = []
    for (const id of base.requestedFor?.({ date, mealType }) ?? []) {
      const food = byId.get(id)
      if (!food) continue
      const item = { foodId: food.id, name: food.name, categories: food.categories }
      // v2.24.0: מאכל שרק חלק מהסועדים אוהבים הוא רק בשבילם, וההמלצה משלימה לאחרים (§5.18)
      const same = requested.filter(
        (o) => o.dinerIds && o.categories.some((c) => food.categories.includes(c)),
      )
      const fans = dinerIds.filter(
        (d) => likes(food, d) && !same.some((o) => o.dinerIds!.includes(d)),
      )
      const partial = fans.length > 0 && !likedByAll(food, dinerIds)
      // סועדים בלי שם אוכלים את המאכל המבוקש הראשון מהסוג
      const guests = partial && same.length === 0 ? Math.max(0, diners - dinerIds.length) : 0
      const size = partial ? fans.length + guests : diners
      requested.push({
        ...item,
        ...(size > 0 ? { servings: defaultServings(food, size) } : {}),
        ...(partial ? { dinerIds: fans, ...(guests > 0 ? { guests } : {}) } : {}),
      })
    }
    const items = recommendMeal({
      ...base,
      locked: requested,
      usage,
      date,
      mealType,
      template: templateFor(base.templates, mealType),
      leftovers,
      diners: base.dinersFor?.({ date, mealType }) ?? base.diners,
      dinerIds,
      maxMinutes: base.maxMinutesFor?.({ date, mealType }),
      cook: base.cookFor?.({ date, mealType }),
      noOven: base.noOvenFor?.({ date, mealType }),
      weekMaxReached: (f) =>
        week !== undefined && reachedWeekLimit(f, { date, mealType }, week) !== undefined,
      sameDay: (id) => eatenSameDay(eaten, id, { date, mealType }),
      nextDay: (id) => eatenNextTo(eaten, id, date),
    })
    for (const item of items) {
      if (item.foodId) addEaten(eaten, item.foodId, { date, mealType }, item.leftoverFrom)
      if (item.foodId && item.leftoverFrom) {
        const k = usedKey(item.foodId, item.leftoverFrom)
        used.set(k, (used.get(k) ?? 0) + (item.servings ?? 0))
      } else if (item.foodId) {
        addUsage(usage, item.foodId, date)
        if (week) addServed(week.served, item.foodId, { date, mealType })
        const extra = (item.servings ?? 0) - groupSize(item, diners)
        if (extra > 0) {
          planned.push({
            foodId: item.foodId,
            name: item.name,
            categories: item.categories,
            from: date,
            mealType,
            servings: extra,
          })
        }
      }
    }
    result.set(targetKey({ date, mealType }), items)
  }
  return result
}

export function targetKey(t: PlanTarget): string {
  return `${t.date}:${t.mealType}`
}

/** טווח ההיסטוריה שצריך לטעון כדי להמליץ על התאריכים האלה. */
export function historyRange(dates: ISODate[]): { from: ISODate; to: ISODate } {
  const sorted = [...dates].sort()
  return { from: addDays(sorted[0], -HISTORY_DAYS), to: addDays(sorted[sorted.length - 1], 3) }
}
