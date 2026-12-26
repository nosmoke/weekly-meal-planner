/**
 * סועדים בשמות (DESIGN §5.17, §5.18, v2.24.0). רשימת הסועדים היא בהגדרות הלוח, בכל מאכל
 * מסומן מי אוהב אותו, ובכל ארוחה מי אוכל. פונקציות טהורות.
 */
import {
  LIMITS,
  MEAL_TYPES,
  dinersFor,
  type Diner,
  type Food,
  type MealEntry,
  type MealItem,
  type MealType,
  type PlannerSettings,
} from '../data/types'

/** מי אוכל בארוחה: סועדים מהרשימה, ועוד כמה בלי שם (אורחים, או מספר שנשמר לפני שהייתה רשימה) */
export type Eaters = { ids: string[]; guests: number }

export function eatersTotal(eaters: Eaters): number {
  return eaters.ids.length + eaters.guests
}

export function sameEaters(a: Eaters, b: Eaters): boolean {
  return (
    a.guests === b.guests &&
    a.ids.length === b.ids.length &&
    a.ids.every((id) => b.ids.includes(id))
  )
}

/** ברירת המחדל של הלוח: מי אוכל בדרך כלל בארוחה הזו */
export function defaultEaters(settings: PlannerSettings, mealType: MealType): Eaters {
  const ids = (settings.diners ?? []).filter((d) => d.meals.includes(mealType)).map((d) => d.id)
  return { ids, guests: Math.max(0, dinersFor(settings, mealType) - ids.length) }
}

/**
 * מי אוכל בארוחה שמורה. סועד שנמחק מהרשימה נשאר במספר, בלי שם. ארוחה מלפני הרשימה:
 * אם המספר שלה הוא ברירת המחדל, אלה הסועדים הקבועים, ואחרת ידוע רק המספר.
 */
export function eatersOf(
  entry: Pick<MealEntry, 'diners' | 'dinerIds'> | undefined,
  settings: PlannerSettings,
  mealType: MealType,
): Eaters {
  const usual = defaultEaters(settings, mealType)
  if (!entry) return usual
  if (!entry.dinerIds && entry.diners === eatersTotal(usual)) return usual
  const ids = (settings.diners ?? []).map((d) => d.id).filter((id) => entry.dinerIds?.includes(id))
  return { ids, guests: Math.max(0, entry.diners - ids.length) }
}

/** מה שנשמר בארוחה. בלוח בלי רשימת סועדים: רק המספר */
export function eatersFields(
  eaters: Eaters,
  settings: Pick<PlannerSettings, 'diners'>,
): Pick<MealEntry, 'diners' | 'dinerIds'> {
  // הכללים דורשים לפחות סועד אחד, גם בארוחה שסומנה כלא רלוונטית
  const diners = Math.min(LIMITS.dinersMax, Math.max(LIMITS.dinersMin, eatersTotal(eaters)))
  return settings.diners?.length ? { diners, dinerIds: eaters.ids } : { diners }
}

export function toggleEater(eaters: Eaters, id: string): Eaters {
  if (eaters.ids.includes(id)) return { ...eaters, ids: eaters.ids.filter((d) => d !== id) }
  return eatersTotal(eaters) >= LIMITS.dinersMax ? eaters : { ...eaters, ids: [...eaters.ids, id] }
}

// ---------- מי אוהב מה ----------

/** הסועד אוהב את המאכל. מאכל שלא סומן בו אף אחד מתאים לכולם */
export function likes(food: Pick<Food, 'likedBy'> | undefined, id: string): boolean {
  return !food?.likedBy?.length || food.likedBy.includes(id)
}

export function likedByAll(
  food: Pick<Food, 'likedBy'> | undefined,
  ids: readonly string[] | undefined,
): boolean {
  return !food?.likedBy?.length || (ids ?? []).every((id) => likes(food, id))
}

/** בלי סועדים שנמחקו מהרשימה. מאכל שרק הם אהבו חוזר להתאים לכולם, כמו שמוצג בעורך המאכל */
export function withKnownLikes<T extends Pick<Food, 'likedBy'>>(
  foods: T[],
  settings: Pick<PlannerSettings, 'diners'>,
): T[] {
  const known = new Set((settings.diners ?? []).map((d) => d.id))
  return foods.map((food) => {
    if (!food.likedBy || food.likedBy.every((id) => known.has(id))) return food
    const { likedBy, ...rest } = food
    const left = likedBy.filter((id) => known.has(id))
    return (left.length > 0 ? { ...rest, likedBy: left } : rest) as T
  })
}

// ---------- מנה שפוצלה בין סועדים (DESIGN §5.18) ----------

/** כמה סועדים אוכלים את הפריט: כל הארוחה, ובמנה שפוצלה רק מי שהמאכל בשבילו */
export function groupSize(item: Pick<MealItem, 'dinerIds' | 'guests'>, mealDiners: number): number {
  return item.dinerIds ? item.dinerIds.length + (item.guests ?? 0) : mealDiners
}

/** משנה בשביל מי הפריט. מנות שהיו כמספר הסועדים שלו מתעדכנות איתו */
function regroup(item: MealItem, dinerIds: string[], guests: number, before: number): MealItem {
  const { guests: _old, ...rest } = item
  const next: MealItem = { ...rest, dinerIds, ...(guests > 0 ? { guests } : {}) }
  const size = dinerIds.length + guests
  return !item.leftoverFrom && item.servings === before && size > 0
    ? { ...next, servings: size }
    : next
}

/**
 * אחרי שינוי של מי שאוכל בארוחה: מי שיצא יורד מהמאכלים שלו, ומי שנוסף מקבל בכל מנה
 * שפוצלה מאכל שהוא אוהב. פריטים לכל הסועדים לא משתנים. מאכל שלא נשאר לו אף אחד יורד.
 */
export function reassignSplits(
  items: MealItem[],
  before: Eaters,
  after: Eaters,
  foods: ReadonlyMap<string, Pick<Food, 'likedBy'>>,
): MealItem[] {
  if (!items.some((i) => i.dinerIds)) return items
  const added = after.ids.filter((id) => !before.ids.includes(id))
  const splits = items.flatMap((item, index) => (item.dinerIds ? [{ item, index }] : []))
  // קבוצות: מאכלים שמפצלים ביניהם את אותו סוג
  const groups: { item: MealItem; index: number }[][] = []
  for (const s of splits) {
    const group = groups.find((g) =>
      g.some((o) => o.item.categories.some((c) => s.item.categories.includes(c))),
    )
    if (group) group.push(s)
    else groups.push([s])
  }
  const next = new Map<number, MealItem | undefined>()
  for (const group of groups) {
    const members = group.map(({ item, index }) => ({
      item,
      index,
      ids: item.dinerIds!.filter((id) => after.ids.includes(id)),
      guests: item.guests ?? 0,
    }))
    for (const id of added) {
      const food = (m: { item: MealItem }) => foods.get(m.item.foodId ?? '')
      if (members.some((m) => m.ids.includes(id))) continue
      ;(members.find((m) => likes(food(m), id)) ?? members[0]).ids.push(id)
    }
    // הסועדים בלי שם: ההפרש נכנס למאכל שיש לו הכי הרבה, או יורד ממנו
    let change = after.guests - before.guests
    for (const m of [...members].sort((a, b) => b.guests - a.guests)) {
      const guests = Math.max(0, m.guests + change)
      change -= guests - m.guests
      m.guests = guests
      if (change === 0) break
    }
    for (const m of members) {
      const size = groupSize(m.item, 0)
      next.set(
        m.index,
        m.ids.length + m.guests > 0 ? regroup(m.item, m.ids, m.guests, size) : undefined,
      )
    }
  }
  return items.flatMap((item, index) => {
    if (!next.has(index)) return [item]
    const changed = next.get(index)
    return changed ? [changed] : []
  })
}

/** בעורך הארוחה: בשביל מי הפריט. כל הסועדים: הפריט כבר לא מפוצל */
export function setItemEaters(item: MealItem, chosen: Eaters, meal: Eaters): MealItem {
  const before = groupSize(item, eatersTotal(meal))
  const next = regroup(item, chosen.ids, chosen.guests, before)
  if (!sameEaters(chosen, meal)) return next
  const { dinerIds: _ids, guests: _guests, ...rest } = next
  return rest
}

/**
 * סועדים שנשארו בלי מאכל במנה שפוצלה: יש מאכל מהסוג הזה רק לחלק מהם, ואין מאכל מהסוג
 * לכולם. מזהים, בלי כפילויות.
 */
export function leftOut(items: readonly MealItem[], ids: readonly string[]): string[] {
  const out = new Set<string>()
  for (const split of items.filter((i) => i.dinerIds)) {
    const same = items.filter((o) => o.categories.some((c) => split.categories.includes(c)))
    if (same.some((o) => !o.dinerIds)) continue
    for (const id of ids) if (!same.some((o) => o.dinerIds!.includes(id))) out.add(id)
  }
  return [...out]
}

/** כמה אורחים נשארו בלי מאכל במנה שפוצלה, כמו `leftOut` */
export function guestsLeftOut(items: readonly MealItem[], guests: number): number {
  let missing = 0
  for (const split of items.filter((i) => i.dinerIds)) {
    const same = items.filter((o) => o.categories.some((c) => split.categories.includes(c)))
    if (same.some((o) => !o.dinerIds)) continue
    const served = same.reduce((sum, o) => sum + (o.guests ?? 0), 0)
    missing = Math.max(missing, guests - served)
  }
  return missing
}

// ---------- ניהול הרשימה בהגדרות ----------

export type DinersChange = Required<Pick<PlannerSettings, 'diners' | 'mealDiners'>>

/** מספר הסועדים הכולל של כל ארוחה, אחרי שינוי ברשימה. 0 לא נשמר (הכללים: 1 עד 30) */
function withTotals(diners: Diner[], guests: (mealType: MealType) => number): DinersChange {
  return {
    diners,
    mealDiners: Object.fromEntries(
      MEAL_TYPES.flatMap((m) => {
        const total = diners.filter((d) => d.meals.includes(m)).length + guests(m)
        return total > 0 ? [[m, Math.min(LIMITS.dinersMax, total)]] : []
      }),
    ),
  }
}

const guestsIn = (settings: PlannerSettings) => (m: MealType) => defaultEaters(settings, m).guests

/**
 * סועד חדש אוכל בכל הארוחות. הוא מחליף סועד אחד בלי שם בכל ארוחה שיש בה כזה, כדי שלוח
 * שהיה בו רק מספר יישאר עם אותו מספר עד שכל השמות נכנסים.
 */
export function addDiner(settings: PlannerSettings, id: string, name: string): DinersChange {
  return withTotals([...(settings.diners ?? []), { id, name, meals: [...MEAL_TYPES] }], (m) =>
    Math.max(0, guestsIn(settings)(m) - 1),
  )
}

export function renameDiner(settings: PlannerSettings, id: string, name: string): DinersChange {
  return withTotals(
    (settings.diners ?? []).map((d) => (d.id === id ? { ...d, name } : d)),
    guestsIn(settings),
  )
}

/** כשהרשימה מתרוקנת, הלוח חוזר למספרים, והם נשארים כמו שהיו */
export function removeDiner(settings: PlannerSettings, id: string): DinersChange {
  const left = (settings.diners ?? []).filter((d) => d.id !== id)
  return left.length > 0
    ? withTotals(left, guestsIn(settings))
    : withTotals([], (m) => Math.max(LIMITS.dinersMin, dinersFor(settings, m)))
}

export function toggleDinerMeal(
  settings: PlannerSettings,
  id: string,
  mealType: MealType,
): DinersChange {
  return withTotals(
    (settings.diners ?? []).map((d) =>
      d.id === id
        ? {
            ...d,
            meals: MEAL_TYPES.filter((m) => d.meals.includes(m) !== (m === mealType)),
          }
        : d,
    ),
    guestsIn(settings),
  )
}

export function setDefaultGuests(
  settings: PlannerSettings,
  mealType: MealType,
  guests: number,
): DinersChange {
  return withTotals(settings.diners ?? [], (m) => (m === mealType ? guests : guestsIn(settings)(m)))
}

export function newDinerId(random: () => number = Math.random): string {
  return `d_${Math.floor(random() * 36 ** 8)
    .toString(36)
    .padStart(8, '0')}`
}
