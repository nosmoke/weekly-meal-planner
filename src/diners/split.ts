/**
 * פיצול מנה בין סועדים (DESIGN §5.18, v2.24.0): כשאין מאכל אחד שכולם אוהבים, כמה מאכלים
 * מאותו סוג שיחד מתאימים לכולם. פונקציות טהורות.
 */
import type { Eaters } from './diners'

export const SPLIT_MAX = 3
/** כמה מועמדים נבדקים בפיצול לשלושה, כדי שהחיפוש יישאר קצר גם במאגר גדול */
const TRIPLE_CANDIDATES = 40

export type SplitOption<T> = {
  value: T
  /** מי מהסועדים שצריכים מאכל אוהב אותו */
  likedBy: string[]
  weight: number
}

function combinations<T>(options: T[], size: number, from = 0): T[][] {
  if (size === 0) return [[]]
  const out: T[][] = []
  for (let i = from; i <= options.length - size; i++) {
    for (const rest of combinations(options, size - 1, i + 1)) out.push([options[i], ...rest])
  }
  return out
}

/**
 * בוחר כמה שפחות מאכלים שיחד מתאימים לכל הסועדים, בהגרלה לפי המשקלים, מבין הצירופים
 * שעומדים ב-`allowed` (זמן ההכנה). `count`: כמה מאכלים מותר, לפי הסדר (למשל [2, 3]).
 */
export function chooseSplit<T>(
  options: SplitOption<T>[],
  need: readonly string[],
  counts: readonly number[],
  allowed: (values: T[]) => boolean,
  rng: () => number,
): SplitOption<T>[] | undefined {
  const usable = options.filter((o) => o.weight > 0 && o.likedBy.length > 0)
  // הגרלה משוקללת: המפתח הגבוה ביותר נבחר, בהסתברות שיחסית למשקל
  const key = (weight: number) => Math.log(Math.max(rng(), 1e-12)) / weight
  for (const count of counts) {
    const pool =
      count < 3 || usable.length <= TRIPLE_CANDIDATES
        ? usable
        : usable
            .map((o) => ({ o, k: key(o.weight) }))
            .sort((a, b) => b.k - a.k)
            .slice(0, TRIPLE_CANDIDATES)
            .map(({ o }) => o)
    const covering = combinations(pool, count).filter((combo) =>
      need.every((id) => combo.some((o) => o.likedBy.includes(id))),
    )
    if (covering.length === 0) continue
    // צירוף גדול יותר רק מוסיף הכנה, ולכן אם אף אחד לא עומד בזמן לא ממשיכים
    return covering
      .map((combo) => ({ combo, k: key(combo.reduce((w, o) => w * o.weight, 1)) }))
      .sort((a, b) => b.k - a.k)
      .find(({ combo }) => allowed(combo.map((o) => o.value)))?.combo
  }
  return undefined
}

/**
 * מי אוכל מה: סועד שאוהב רק מאכל אחד מקבל אותו, ומי שאוהב כמה מצטרף למאכל שיש לו כבר
 * הכי הרבה סועדים. סועדים בלי שם אוכלים את המאכל הזה.
 */
export function assignSplit(
  likedBy: readonly (readonly string[])[],
  need: readonly string[],
  guests: number,
): Eaters[] {
  const groups: Eaters[] = likedBy.map(() => ({ ids: [], guests: 0 }))
  const options = need.map((id) => ({
    id,
    dishes: likedBy.flatMap((ids, i) => (ids.includes(id) ? [i] : [])),
  }))
  const biggest = (dishes: number[]) =>
    dishes.reduce((best, i) => (groups[i].ids.length > groups[best].ids.length ? i : best))
  for (const { id, dishes } of [...options].sort((a, b) => a.dishes.length - b.dishes.length)) {
    if (dishes.length > 0) groups[biggest(dishes)].ids.push(id)
  }
  if (guests > 0) groups[biggest(groups.map((_, i) => i))].guests = guests
  // לפי הסדר של הסועדים בארוחה
  return groups.map((g) => ({ ...g, ids: need.filter((id) => g.ids.includes(id)) }))
}
